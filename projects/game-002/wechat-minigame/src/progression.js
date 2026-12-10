import { resultWon, THEMES, BILLS, billFor, HOME_THEMES, PIGS } from './config.js';

const MAP_NAMES = ['丛林', '办公桌', '海岛', '便利店', '夜市', '地铁', '游乐场', '澡堂', '麻将馆', '健身房', '海底捞', '月球'];
export const ROADMAP_CHAPTERS = Object.freeze(['第 1–12 关（逆袭篇）', '第 13–24 关（暴富篇）']);
export const chapterFor = stage => stage >= 13 ? 1 : 0;

export function roadmapFor(state, chapter = chapterFor(state.stage)) {
  chapter = chapter === 1 ? 1 : 0;
  const highest = Math.max(1, state.stage, state.maxStage || 1);
  const cleared = Math.min(BILLS.length, Math.max(highest - 1, resultWon(state.result) ? state.stage : 0));
  const nodes = BILLS.map((bill, i) => {
    const stage = i + 1, theme = THEMES[i % THEMES.length];
    const status = stage <= cleared ? 'paid': stage === state.stage ? 'current': stage <= highest ? 'open': 'locked';
    const home = HOME_THEMES.find(t => t.unlockStage === stage && stage > 1);
    const pig = Object.values(PIGS).find(p => p.unlockStage === stage);
    const milestone = [home ? `解锁${home.name}` : '', pig ? `新猪登场：${pig.name}` : '',
      stage === 12 ? '达成财务自由登月！开启暴富篇': stage === 24 ? '火星首付还清！': '',
      stage < 24 ? `还清本章 → 解锁第 ${stage+1} 关${stage < 12 ? '新场景': '进阶账单'}` : '还清本章 → 开启无限冲榜'].filter(Boolean).join('· ');
    return { ...theme, themeName: stage === 24 ? '火星基地' : theme.name, mapName: stage === 24 ? '火星' : MAP_NAMES[i % THEMES.length], ...bill, stage, status, stars: state.stageStars?.[stage] || 0,
      statusText: status === 'paid'? '✓ 已还清': status === 'current'? '当前': status === 'open'? '已解锁': '未解锁',
      gift: !!home, giftUnlocked: !!home && highest >= stage, milestone,
      milestoneUnlocked: stage === 12 || stage === 24 ? cleared >= stage : highest >= stage };
  });
  const endless = { id: 'infinite', stage: 25, icon: 'infinity', ...billFor(Math.max(25,state.stage)), mapName: '无尽',
    status: state.stage >= 25 ? 'current': highest >= 25 ? 'open': 'locked',
    statusText: state.stage >= 25 ? '当前': highest >= 25 ? '已解锁': '未解锁',
    milestone: '账单持续递增 · 逆袭没有终点', milestoneUnlocked: highest >= 25 };
  nodes.push(endless);
  return { highest, cleared, nodes, endless, chapter, pageNodes: nodes.slice(chapter*12,chapter*12+12),
    summary: `已还清 ${cleared}/24 关${cleared === 24 ? ' · 全通！无尽模式': ''}` };
}

export function nextGoalFor(state) {
  const next = state.stage + 1, theme = THEMES[(next-1)%THEMES.length];
  const destination = `下一站：第 ${next} 关 ${theme.name}`;
  const home = HOME_THEMES.find(theme => theme.unlockStage > state.stage);
  const hope = [home ? `抵达第 ${home.unlockStage} 关解锁 ${home.name}！` : '',
    state.stage === 11 ? '还清第 12 张账单，达成财务自由登月！'
      : state.stage >= 24 ? '十二大场景循环，无限冲榜继续！'
      : state.stage >= 12 ? '暴富篇进阶账单，向火星首付冲刺！' : ''].filter(Boolean).join(' ');
  return `${(state.result === false || state.result?.won === false) ? '再试一次，还清本关就能出发！': ''}${destination} · ${hope}`;
}
