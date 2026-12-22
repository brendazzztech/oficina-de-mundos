// O diagrama reutiliza a ideia presente nas duas galáxias dos exemplos.
const diario = example().items.find(item => item.title === 'Diário de bordo');
document.querySelectorAll('.mapa canvas').forEach((canvas, i) => {
  const ctx = canvas.getContext('2d');
  ctx.translate(180, 130);
  if (i === 2) paintObject(ctx, diario, 82);
  else {
    const color = i * 2;
    const c = ctx;
    c.scale(.84, .84);
    const randomPoint = random(84 + color);
    const tone = palette[color];
    c.rotate(-0.32 + color * 0.15);
    glow(c, 0, 0, 188, 108, tone + '43');
    for (let i = 0; i < 430; i++) {
      const arm = i % 3;
      const r = randomPoint() ** 1.7 * 185;
      const a = arm * TAU / 3 + r * 0.026 + randomPoint() * 0.85;
      c.globalAlpha = 0.22 + randomPoint() * 0.62;
      dot(c, r * cos(a), r * sin(a) * 0.56, 0.45 + randomPoint() * 1.75, i % 4 ? tone : '#fff2e3');
    }
    c.globalAlpha = 1;
    glow(c, 0, 0, 69, 27, tone + 'a9');
    glow(c, 0, 0, 33, 15, '#fff2e3dc');
  }
});
