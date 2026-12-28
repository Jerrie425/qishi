// Only remote browsers may fall back to their own origin.
export const localPage=/^(?:127(?:\.\d{1,3}){3}|localhost|\[::1\]|\[::\]|0\.0\.0\.0)$/i.test(location.hostname)
export function shareBase(origin){
 return origin||(localPage?'':location.origin)
}
