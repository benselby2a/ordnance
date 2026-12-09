// The sky's reflection map, shared: set once after the sky is built (app.js), read by every metallic material made afterwards.
// Without it steel reflects nothing and looks like plastic; with it the sky, horizon and sun glow show in the metal.
export const ENV = { tex: null };
export const setEnv = (tex) => { ENV.tex = tex; };
