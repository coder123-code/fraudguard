// Hand-authored Lottie animation: a shield with a drawing check mark and radar rings.
const ease = { i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } };
const ease3 = { i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } };
const tr = { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } };
const st = (rgb, w, o = 100) => ({ ty: "st", c: { a: 0, k: [...rgb, 1] }, o: { a: 0, k: o }, w: { a: 0, k: w }, lc: 2, lj: 2 });

const ring = (ind, start, rgb) => ({
  ddd: 0, ind, ty: 4, nm: `ring${ind}`, sr: 1, ao: 0, bm: 0,
  ip: start, op: start + 120, st: start,
  ks: {
    o: { a: 1, k: [{ t: 0, s: [70], ...ease }, { t: 100, s: [0] }] },
    r: { a: 0, k: 0 }, p: { a: 0, k: [100, 100, 0] }, a: { a: 0, k: [0, 0, 0] },
    s: { a: 1, k: [{ t: 0, s: [45, 45, 100], ...ease3 }, { t: 100, s: [110, 110, 100] }] },
  },
  shapes: [{ ty: "gr", it: [{ ty: "el", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [170, 170] }, d: 1 }, st(rgb, 2.5), tr] }],
});

const shieldPath = {
  ty: "sh",
  ks: {
    a: 0,
    k: {
      c: true,
      v: [[0, -50], [42, -34], [38, 16], [0, 52], [-38, 16], [-42, -34]],
      i: [[-16, 0], [-14, -4], [0, -14], [20, -6], [-8, 22], [0, 14]],
      o: [[16, 0], [0, 14], [-8, 22], [-20, -6], [0, -14], [14, -4]],
    },
  },
};

const shieldLottie = {
  v: "5.7.4", fr: 60, ip: 0, op: 160, w: 200, h: 200, nm: "shield", ddd: 0, assets: [],
  layers: [
    {
      ddd: 0, ind: 1, ty: 4, nm: "check", sr: 1, ao: 0, bm: 0, ip: 0, op: 160, st: 0,
      ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [100, 100, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } },
      shapes: [{
        ty: "gr",
        it: [
          { ty: "sh", ks: { a: 0, k: { c: false, v: [[-17, 2], [-5, 14], [18, -12]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] } } },
          st([1, 1, 1], 7),
          { ty: "tm", s: { a: 0, k: 0 }, e: { a: 1, k: [{ t: 14, s: [0], ...ease }, { t: 44, s: [100] }] }, o: { a: 0, k: 0 }, m: 1 },
          tr,
        ],
      }],
    },
    {
      ddd: 0, ind: 2, ty: 4, nm: "shield", sr: 1, ao: 0, bm: 0, ip: 0, op: 160, st: 0,
      ks: {
        o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [100, 100, 0] }, a: { a: 0, k: [0, 0, 0] },
        s: { a: 1, k: [{ t: 0, s: [80, 80, 100], ...ease3 }, { t: 18, s: [104, 104, 100], ...ease3 }, { t: 30, s: [100, 100, 100], ...ease3 }, { t: 100, s: [100, 100, 100], ...ease3 }, { t: 130, s: [105, 105, 100], ...ease3 }, { t: 160, s: [100, 100, 100] }] },
      },
      shapes: [{
        ty: "gr",
        it: [
          shieldPath,
          { ty: "fl", c: { a: 0, k: [0.42, 0.36, 0.95, 1] }, o: { a: 0, k: 95 }, r: 1 },
          st([0.55, 0.85, 1], 3),
          tr,
        ],
      }],
    },
    ring(3, 0, [0.4, 0.45, 0.98]),
    ring(4, 40, [0.13, 0.83, 0.93]),
    ring(5, 80, [0.55, 0.36, 0.96]),
  ],
};

export default shieldLottie;
