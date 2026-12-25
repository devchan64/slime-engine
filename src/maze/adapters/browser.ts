export const scheduleFrame = (tick:FrameRequestCallback) => requestAnimationFrame(tick);
export const cancelFrame = (handle:number) => cancelAnimationFrame(handle);
