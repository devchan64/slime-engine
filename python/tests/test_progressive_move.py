from unittest import TestCase
from slime_engine.battle_routes import (
    battle_routes, battle_step_charge, forecast_route, movement_reserve, reachable_steps,
)


class ProgressiveMoveTests(TestCase):
    def setUp(self):
        self.road = dict(baseCost=1, extraCost=0, extraChanceBasisPoints=0)
        self.board = dict(columns=11, rows=1, elevations=[[0]*11], tiles=['a'*11],
                          apCosts=dict(a=self.road), movementApPolicy=1)
        self.actor = dict(position=dict(column=0,row=0))
        self.path = tuple((x,0) for x in range(1,11))

    def test_progressive_budget_and_split(self):
        costs = [forecast_route(self.board,self.path[:n]).minimum for n in range(1,11)]
        self.assertEqual(costs,[1,2,3,4,6,8,11,14,19,24])
        for split in range(10):
            self.assertEqual(forecast_route(self.board,self.path[:split]).minimum +
                             forecast_route(self.board,self.path[split:],moved=split).minimum,24)
        self.assertEqual(reachable_steps(self.board,self.path,18),8)
        for budget in range(1,25):
            paths=list(battle_routes(self.board,self.actor,set(),base_ap_budget=budget))
            self.assertEqual(len(paths)-1,sum(c<=budget for c in costs))
            for weight,_,path in paths:
                self.assertEqual(weight,forecast_route(self.board,path).weighted)

    def test_shorter_route_beats_terrain_detour_when_surcharge_applies(self):
        self.board.update(columns=5,rows=2,tiles=['abaaa','aaaaa'],elevations=[[0]*5]*2)
        self.board['apCosts']['b']=dict(self.road,baseCost=4)
        def route():
            return next(path for _,p,path in battle_routes(self.board,self.actor,set(),base_ap_budget=9)
                        if p==dict(column=4,row=0))
        self.assertEqual(len(route()),4)
        del self.board['movementApPolicy']
        self.assertEqual(len(route()),6)

    def test_no_roll_when_surcharge_unaffordable_and_no_legacy_change(self):
        self.actor.update(movedSteps=4)
        self.assertEqual(len(list(battle_routes(self.board,self.actor,set(),first_step_ap=1,future_step_ap=9))),1)
        self.assertIsNone(battle_step_charge(self.board,self.actor['position'],1,draw=self.fail,moved=4))
        self.road.update(extraCost=1,extraChanceBasisPoints=5000)
        self.assertEqual(forecast_route(self.board,self.path[:1],moved=4),(2,3,25000))
        self.assertEqual(battle_step_charge(self.board,self.actor['position'],2,draw=lambda:0,moved=4).balance_after,-1)
        del self.board['movementApPolicy']
        self.assertEqual(forecast_route(self.board,self.path[:1],moved=4),(1,2,15000))

    def test_reserve(self):
        self.assertEqual([movement_reserve(ap,2,3,3,1) for ap in range(4,8)],
                         ['low','conditional','attack','both'])
        self.assertEqual(movement_reserve(9,2,3,3,None),'attack')
