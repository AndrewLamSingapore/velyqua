import type { SyntheticScenario } from './syntheticAquarium';

export const labChinese = {
  scenarios: { baseline: '完整检测', missing: '缺少亚硝酸盐检测', stale: '亚硝酸盐检测过期', nitrite: '检出亚硝酸盐', nitrate: '硝酸盐偏高' } satisfies Record<SyntheticScenario, string>,
  states: { all_clear: '未触发当前规则', needs_attention: '需要关注', more_information_needed: '需要更多信息' },
  parameters: { ammonia: '氨', nitrite: '亚硝酸盐', nitrate: '硝酸盐' },
  confidence: { strong: '较充分', partial: '部分', limited: '有限' },
  reasons: {
    baseline: '近期氨和亚硝酸盐均为零，硝酸盐低于当前规则的关注阈值。',
    missing: '缺少影响判断的检测数据，不能据此认定水质无异常。',
    stale: '影响判断的检测数据已过期，需要重新确认。',
    nitrite: '近期已确认的亚硝酸盐读数高于零。',
    nitrate: '当前虚构硝酸盐读数为 60 mg/L；可比较少量换水的算术估计。'
  } satisfies Record<SyntheticScenario, string>
};

const sourceReasons: Record<SyntheticScenario, string> = {
  baseline: 'Recent ammonia and nitrite are zero, and nitrate is below the current attention threshold.',
  missing: 'VELYQUA will not claim the tank is clear while a decision-critical reading is missing.',
  stale: 'A decision-critical reading is stale, future-dated, malformed or has an unsupported unit.',
  nitrite: 'Nitrite is above zero in a confirmed recent test.',
  nitrate: 'The latest nitrate reading is 60 mg/L. VELYQUA recommends comparing small changes before acting.'
};

export function syntheticReasonChinese(scenario: SyntheticScenario, reason: string): string {
  return reason === sourceReasons[scenario] ? labChinese.reasons[scenario] : '规则说明已变化，中文解释待复核。原文：' + reason;
}
