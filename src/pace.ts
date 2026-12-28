// Only local, interactive games use this UI delay.
export const turnDelay = (watch: boolean, speed: number) => (watch ? 1120 : 780) / speed
