// iPhone ve yeni Android'ler videoyu HDR çeker. Tarayıcı onu SDR'ye çevirirken en parlak ışığa yer açmak
// için her şeyi kısar: kâğıt beyazı 255 yerine 187 olur, video solgun ve karanlık çıkar.

/** Tarayıcının kısılmış verdiği kâğıt beyazı (0-1). Ölçülebiliyorsa ölçülen kullanılır. */
export const BEYAZ = 187 / 255;
const DIZ = 0.75;    // buraya kadar tonlar aynen geri açılır, üstü yumuşakça sıkışır

/** Kısılmış tonu yerine getirir. 0 → 0, 1 → 1, arada hep artar; parlak yerler yanmaz. */
export function egri(v, beyaz = BEYAZ) {
  const x = v / beyaz, enCok = 1 / beyaz;
  if (enCok < 1.04 || x <= DIZ) return Math.min(1, x);
  return DIZ + (1 - DIZ) * (1 - (1 - (x - DIZ) / (enCok - DIZ)) ** ((enCok - DIZ) / (1 - DIZ)));
}
export const tablo = (n, beyaz) => Array.from({ length: n }, (_, i) => egri(i / (n - 1), beyaz));

/** Bilinen bir HDR beyazını (%75 HLG) tarayıcıya çevirtip ne verdiğine bakar. */
function beyaziOlc() {
  try {
    const en = 16, boy = 16, veri = new Uint16Array(en * boy + 2 * (en / 2) * (boy / 2)).fill(512);
    veri.fill(64 + Math.round(0.75 * 876), 0, en * boy);
    const kare = new VideoFrame(veri, { format: "I420P10", codedWidth: en, codedHeight: boy, timestamp: 0, colorSpace: { primaries: "bt2020", transfer: "hlg", matrix: "bt2020-ncl", fullRange: false } });
    const c = new OffscreenCanvas(en, boy).getContext("2d");
    c.drawImage(kare, 0, 0);
    kare.close();
    const v = c.getImageData(8, 8, 1, 1).data[1] / 255;
    return v > 0.4 ? v : BEYAZ;
  } catch { return BEYAZ; }
}

/** HDR kareyi SDR tuvale çizer. Dönen tuval bir sonraki çağrıya kadar geçerlidir. */
export function hdrCevirici(en, boy) {
  const ara = new OffscreenCanvas(en, boy), c = ara.getContext("2d", { alpha: false });
  const cikis = new OffscreenCanvas(en, boy), gl = cikis.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return (ciz) => { ciz(c); return ara; };
  const derle = (tur, kod) => { const s = gl.createShader(tur); gl.shaderSource(s, kod); gl.compileShader(s); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, derle(gl.VERTEX_SHADER, `#version 300 es
    out vec2 y; void main() { y = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(y.x * 2. - 1., 1. - y.y * 2., 0, 1); }`));
  gl.attachShader(p, derle(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; in vec2 y; uniform sampler2D kare, egri; out vec4 renk;
    float e(float v) { return texture(egri, vec2((v * 255. + .5) / 256., .5)).r; }
    void main() { vec3 k = texture(kare, y).rgb; renk = vec4(e(k.r), e(k.g), e(k.b), 1); }`));
  gl.linkProgram(p); gl.useProgram(p); gl.viewport(0, 0, en, boy);
  const doku = (birim, suzgec) => {
    gl.activeTexture(gl.TEXTURE0 + birim); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, suzgec], [gl.TEXTURE_MAG_FILTER, suzgec], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  doku(1, gl.NEAREST);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 1, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from(tablo(256, beyaziOlc()), (v) => Math.round(v * 255)));
  gl.uniform1i(gl.getUniformLocation(p, "egri"), 1); gl.uniform1i(gl.getUniformLocation(p, "kare"), 0);
  doku(0, gl.NEAREST);
  return (ciz) => {
    ciz(c);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ara);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return cikis;
  };
}
