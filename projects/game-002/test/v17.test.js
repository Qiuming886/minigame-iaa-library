import test from 'node:test';
import assert from 'node:assert/strict';
import * as h5Model from '../src/model.js';
import * as wxModel from '../wechat-minigame/src/model.js';
import * as h5Config from '../src/config.js';
import * as wxConfig from '../wechat-minigame/src/config.js';
import { WxUI } from '../wechat-minigame/wxUI.js';
import { canvasMock } from './helpers/wechat.js';
import { h5Fixture } from './helpers/h5.js';

const NOW = new Date(2026, 11, 7, 12).getTime();
const CAPS = { weapon: 18, resonance: 20, hamster: 18, rare: 20, crit: 20, time: 15 };
const BASES = { weapon: 75, resonance: 110, hamster: 130, rare: 100, crit: 95, time: 90 };

for (const [host, api, config] of [['H5', h5Model, h5Config], ['WeChat', wxModel, wxConfig]]) {
  const make = () => new api.GameModel(null, () => .99, NOW);

  test(`V17 ${host}: all 24 bills have strictly increasing normalized difficulty, including chapter rollover`, () => {
    const m = make();
    assert.deepEqual(config.BILLS.slice(0, 12).map(b => b.target),
      [150, 420, 1050, 2400, 5200, 10500, 20000, 36000, 64000, 110000, 185000, 310000]);
    let previous = 0;
    for (let stage = 1; stage <= 24; stage++) {
      m.state.stage = stage;
      assert.equal(m.stageCoinScale, 1.42 ** (stage - 1));
      if (stage >= 13) assert.equal(m.bill.target, Math.round(310000 * 1.52 ** (stage - 12) / 500) * 500);
      const difficulty = m.bill.target / (18 * m.stageCoinScale);
      assert.ok(difficulty > previous, `stage ${stage}: ${difficulty} must exceed ${previous}`);
      previous = difficulty;
    }
    assert.ok(previous > 820 && previous < 825);
    for (let stage = 25; stage <= 40; stage++) {
      assert.equal(config.billFor(stage).target, Math.round(config.BILLS[23].target * 1.52 ** (stage - 24) / 500) * 500);
    }
  });

  test(`V17 ${host}: only paid victories in stages 1–3 refund stamina, once`, () => {
    for (let stage = 1; stage <= 25; stage++) for (const won of [false, true]) {
      const m = make();
      m.state.stage = stage;
      assert.equal(m.startRound(NOW), true);
      assert.equal(m.state.stamina, 4);
      m.state.earned = won ? m.bill.target : m.bill.target - 1;
      assert.equal(m.settle(NOW).paid, won);
      const stamina = won && stage <= 3 ? 5 : 4;
      assert.equal(m.state.stamina, stamina, `stage ${stage}, won=${won}`);
      m.settle(NOW);
      assert.equal(m.state.stamina, stamina, 'settlement cannot refund twice');
      assert.equal(m.nextStage(NOW), true);
      assert.equal(m.state.stage, stage + (won ? 1 : 0));
      assert.equal(m.state.stamina, stamina - 1);
      m.startRound(NOW);
      assert.equal(m.state.stamina, stamina - 1, 'nextStage already paid for this round');
    }
    for (const stage of [1, 2, 3]) {
      const m = make();
      Object.assign(m.state, { stage, stamina: 2, earned: config.billFor(stage).target });
      m.settle(NOW);
      assert.equal(m.state.stamina, 2, 'unpaid rounds never earn a refund');
    }
  });

  test(`V17 ${host}: regeneration takes 12 minutes per point and 60 minutes from empty to full`, () => {
    assert.equal(api.STAMINA_REGEN_MS, 720_000);
    const m = make();
    m.state.stamina = 0;
    assert.equal(m.startRound(NOW), false);
    assert.equal(m.recoverStamina(NOW + 719_999), 0);
    assert.equal(m.recoverStamina(NOW + 720_000), 1);
    assert.equal(m.state.stamina, 1);
    const copy = new api.GameModel(m.save(), () => .99, NOW + 3_599_999);
    assert.equal(copy.state.stamina, 4);
    assert.equal(copy.recoverStamina(NOW + 3_600_000), 1);
    assert.equal(copy.state.stamina, 5);
    assert.equal(copy.recoverStamina(NOW + 7_200_000), 0);
  });

  test(`V17 ${host}: rent caps at eight hours across online accrual, reload and claims`, () => {
    assert.equal(api.HOME_CAP_SECONDS, 28800);
    const m = make();
    m.state.home.nest[0] = 1;
    assert.equal(m.accrueHome(NOW + 2 * 3600000), 720);
    assert.equal(m.accrueHome(NOW + 8 * 3600000), 2880);
    const copy = new api.GameModel(m.save(), () => .99, NOW + 24 * 3600000);
    assert.equal(copy.state.home.bankSeconds, 28800);
    assert.equal(copy.homeClaimable, 2880);
    assert.equal(copy.claimHome(1, NOW + 24 * 3600000), 2880);
    assert.equal(copy.state.home.bankSeconds, 0);
    assert.equal(copy.accrueHome(NOW + 24 * 3600000 + 60000), 6);
  });

  test(`V17 ${host}: six additive bonds cap at 3.25x and happy rent at 4.225x`, () => {
    const m = make();
    Object.assign(m.state, { stage: 16, maxStage: 16, wallet: 1e9 });
    assert.equal(m.homeRentMultiplier, 1);
    const multipliers = [1.25, 1.55, 1.9, 2.3, 2.75, 3.25];
    const prices = [6200, 38000, 220000, 1400000, 8500000, 52000000];
    const rates = [22, 55, 180, 650, 2400, 9000];
    for (const [i, theme] of config.HOME_THEMES.entries()) {
      const items = config.FURNITURE_ITEMS.filter(item => item.themeId === theme.id);
      assert.equal(items.reduce((n, item) => n + item.price, 0), prices[i]);
      assert.equal(items.reduce((n, item) => n + item.ratePerMinute, 0), rates[i]);
      for (const item of items.slice(0, 5)) assert.equal(m.buyFurniture(item.id, NOW), true);
      assert.equal(m.homeRentMultiplier, i ? multipliers[i - 1] : 1, 'partial sets add no bond');
      assert.equal(m.buyFurniture(items[5].id, NOW), true);
      assert.equal(m.homeRentMultiplier, multipliers[i]);
    }
    Object.assign(m.state.home.care, { clean: 100, hunger: 100, poops: [] });
    assert.equal(m.homeCareMultiplier, 1.3);
    assert.ok(Math.abs(m.homeRentMultiplier * m.homeCareMultiplier - 4.225) < 1e-12);
    assert.equal(m.homeRatePerMinute, 9000 * 4.225);
    m.equipFurniture('abstract-wall', NOW);
    assert.equal(m.homeRentMultiplier, 3.25, 'unequipping preserves collection bonds');
    assert.equal(m.homeRatePerMinute, (9000 - 650) * 4.225);
  });

  test(`V17 ${host}: all six skills buy every deeper level at 1.92 pricing and persist their caps`, () => {
    const m = make();
    assert.deepEqual(Object.fromEntries(config.SKILLS.map(s => [s.id, s.max])), CAPS);
    assert.deepEqual(Object.fromEntries(config.SKILLS.map(s => [s.id, s.base])), BASES);
    for (const spec of config.SKILLS) {
      for (let level = 0; level < CAPS[spec.id]; level++) {
        const cost = Math.round(BASES[spec.id] * 1.92 ** level);
        assert.equal(m.skillCost(spec.id), cost);
        m.state.wallet = cost - 1;
        assert.equal(m.upgrade(spec.id, NOW), false);
        m.state.wallet = cost;
        assert.equal(m.upgrade(spec.id, NOW), true);
        assert.equal(m.state.wallet, 0);
      }
      m.state.wallet = 1e9;
      assert.equal(m.upgrade(spec.id, NOW), false);
      assert.equal(m.state.wallet, 1e9);
    }
    assert.deepEqual(new api.GameModel(m.save(), () => .99, NOW).state.skills, CAPS);
    assert.equal(m.duration, 55);
    for (let level = 0; level <= 18; level++) {
      m.state.skills.weapon = level;
      assert.equal(m.weaponTier, level >= 15 ? 5 : level >= 10 ? 4 : level >= 6 ? 3 : level >= 2 ? 2 : 1);
      m.state.skills.hamster = level;
      assert.equal(m.hamsterInterval, Math.max(.55, 2.5 - level * .11));
    }
    assert.equal(m.hamsterInterval, .55);
    m.state.stage = 2;
    m.state.activePerks = ['redbullHamster'];
    assert.equal(m.hamsterInterval, .275);
    for (let level = 0; level <= 15; level++) {
      m.state.skills.time = level;
      assert.equal(m.duration, 25 + level * 2);
    }
  });
}

for (const stage of [1, 2, 3, 4, 12, 24]) for (const won of [false, true]) {
  test(`V17 H5 result refund banner: stage ${stage}, won=${won}`, async t => {
    const m = new h5Model.GameModel(null, () => .99, NOW);
    Object.assign(m.state, { stage, phase: 'settled', result: won, roundPaid: true });
    const f = await h5Fixture(t, m);
    assert.equal(f.el('stamina-return').hidden, !(won && stage <= 3));
  });
}

test('V17 WeChat refund banner and stamina countdown use the new pacing', () => {
  const m = new wxModel.GameModel(null, () => .99, NOW), c = canvasMock().ctx;
  const app = { model: m, c, width: 320, safeTop: 24, bottom: 548, hits: [], audio: { muted: true, play() {} }, resultElapsed: 1, reducedMotion: true, now: () => NOW + 120000 };
  const ui = new WxUI(app);
  for (const stage of [1, 2, 3, 4, 12, 24]) for (const won of [false, true]) {
    Object.assign(m.state, { stage, phase: 'settled', result: won, roundPaid: true });
    c.calls.length = 0;
    ui.result();
    const banner = c.calls.find(([op, text]) => op === 'fillText' && text === '连胜奖励：体力 +1 返还！');
    assert.equal(!!banner, won && stage <= 3);
    if (banner) assert.ok(banner[3] < app.bottom && banner[3] > app.safeTop);
    assert.equal(c.depth, 0);
  }
  m.state.stamina = 4;
  c.calls.length = 0;
  ui.stamina();
  assert.ok(c.calls.some(([op, text]) => op === 'fillText' && text === '每 12 分钟恢复 1 点 · 下次 600秒'));
});
