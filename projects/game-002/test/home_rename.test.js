import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/model.js';
import { DEFAULT_HOME_NAME } from '../src/config.js';

test('home name defaults, renames with 1-10 char cap, persists across save/load, and resets', () => {
  const model = new GameModel();
  assert.equal(model.state.home.name, DEFAULT_HOME_NAME);

  assert.equal(model.renameHome('   '), false);
  assert.equal(model.state.home.name, DEFAULT_HOME_NAME);

  assert.equal(model.renameHome('  暴富猪猪屋  '), true);
  assert.equal(model.state.home.name, '暴富猪猪屋');

  const reloaded = new GameModel(model.save());
  assert.equal(reloaded.state.home.name, '暴富猪猪屋');

  assert.equal(reloaded.renameHome('一二三四五六七八九十多余字'), true);
  assert.equal(reloaded.state.home.name, '一二三四五六七八九十');

  reloaded.reset();
  assert.equal(reloaded.state.home.name, DEFAULT_HOME_NAME);
});

test('legacy save without home.name falls back to DEFAULT_HOME_NAME', () => {
  const model = new GameModel();
  const saved = JSON.parse(model.save());
  delete saved.state.home.name;
  const restored = new GameModel(saved);
  assert.equal(restored.state.home.name, DEFAULT_HOME_NAME);
});
