// Text, squeezed (deflate) and written in letters that fit through anything (base64), and back.
const flow = async (s, S) => new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new S('deflate'))).arrayBuffer());
export const flow64 = async t => { const b = await flow(t, CompressionStream); let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); };
export const flat64 = async t => new TextDecoder().decode(await flow(Uint8Array.from(atob(String(t)), c => c.charCodeAt(0)), DecompressionStream));
