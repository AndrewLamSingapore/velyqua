import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { syntheticAquarium, syntheticScenarios } from './syntheticAquarium';
import type { SyntheticScenario } from './syntheticAquarium';
import { labChinese, syntheticReasonChinese } from './syntheticAquariumChinese';

export function SyntheticAquariumLab() {
  const [chinese, setChinese] = useState(false);
  const t = (en: string, zh: string) => chinese ? zh : en;
  const [scenario, setScenario] = useState<SyntheticScenario>('baseline');
  const [percentage, setPercentage] = useState(25);
  const [source, setSource] = useState(5);
  const { readings, recommendation, preview } = syntheticAquarium(scenario, percentage, source);
  const states = { all_clear: 'No rule triggered', needs_attention: 'Needs attention', more_information_needed: 'More information needed' };
  return <View style={styles.shell}>
    <View style={styles.row}>{([false, true] as const).map(value => <Pressable key={String(value)} accessibilityRole="button" accessibilityState={{ selected: chinese === value }} onPress={() => setChinese(value)} style={[styles.button, chinese === value && styles.active]}><Text style={styles.buttonText}>{value ? '简体中文' : 'English'}</Text></Pressable>)}</View>
    <Text style={styles.eyebrow}>{t('SYNTHETIC DECISION LAB · LOCAL RULES', '虚构决策实验 · 本地规则')}</Text>
    <Text accessibilityRole="header" style={styles.title}>{t("Change the evidence. See the decision.", "改变检测数据，观察判断结果。")}</Text>
    <Text style={styles.body}>{t("Explore the actual VELYQUA rule engine on a fictional freshwater tank. No account, model call or sensor required. This is not a real tank assessment or a safety guarantee.", "在虚构淡水鱼缸场景中体验维澜的实际规则引擎。无需账号、模型调用或传感器。本实验不是实际鱼缸评估，也不构成安全保证。")}</Text>
    <Text style={styles.label}>{t("Select the teaching scenario", "选择教学场景")}</Text>
    <View style={styles.row}>{syntheticScenarios.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: scenario === item.id }} onPress={() => setScenario(item.id)} style={[styles.button, scenario === item.id && styles.active]}><Text style={styles.buttonText}>{chinese ? labChinese.scenarios[item.id] : item.label}</Text></Pressable>)}</View>
    <View style={styles.panel}>
      <Text style={styles.label}>{t("Fictional readings (mg/L)", "虚构读数（mg/L）")}</Text>
      {(['ammonia','nitrite','nitrate'] as const).map(parameter => { const reading = readings.find(item => item.parameter === parameter); return <Text key={parameter} style={styles.body}>{chinese ? labChinese.parameters[parameter] : parameter}: {reading?.value ?? t('not available','无数据')}{parameter === 'nitrite' && scenario === 'stale' ? t(' · stale',' · 已过期') : ''}</Text>; })}
      <Text accessibilityLiveRegion="polite" style={styles.title}>{chinese ? labChinese.states[recommendation.state] : states[recommendation.state]}</Text>
      <Text style={styles.body}>{chinese ? syntheticReasonChinese(scenario, recommendation.reason) : recommendation.reason}</Text>
      <Text style={styles.body}>{t('Rule confidence: ', '规则证据充分度：')}{chinese ? labChinese.confidence[recommendation.confidence] : recommendation.confidence}{t(' (synthetic inputs only)', '（仅限虚构输入）')}</Text>
    </View>
    <Text style={styles.label}>{t("Hypothetical replacement-water nitrate (mg/L)", "假设补充水的硝酸盐浓度（mg/L）")}</Text>
    <View style={styles.row}>{[0,5,30,60].map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: source === value }} onPress={() => setSource(value)} style={[styles.button, source === value && styles.active]}><Text style={styles.buttonText}>{value}</Text></Pressable>)}</View>
    <Text style={styles.label}>{t("Hypothetical water replacement (not a recommendation)", "假设换水比例（并非建议）")}</Text>
    <View style={styles.row}>{[0,10,25,50].map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: percentage === value }} onPress={() => setPercentage(value)} style={[styles.button, percentage === value && styles.active]}><Text style={styles.buttonText}>{value}%</Text></Pressable>)}</View>
    {preview && <View style={styles.panel}><Text style={styles.label}>{t("No-change baseline → arithmetic estimate", "不换水基准 → 算术估计")}</Text><Text accessibilityLiveRegion="polite" style={styles.title}>{preview.currentNitrate} → {preview.estimatedNitrate} mg/L</Text><Text style={styles.body}>{chinese ? (preview.limitation === 'Arithmetic estimate only. It does not predict biological change, mixing error or future waste production.' ? '仅为算术估计，不预测生物变化、混合误差或未来废物产生。' : '原始限制说明：' + preview.limitation) : preview.limitation}{t(' This estimate does not resolve ammonia or nitrite risk, and is not a care instruction.', ' 此估计不能消除氨或亚硝酸盐风险，也不是饲养操作指令。')}</Text></View>}
    <Text style={styles.body}>{t("Fictional scenarios are never written to real tank records. No diagnosis, welfare outcome, live telemetry or equipment control is implied.", "虚构场景不会写入真实鱼缸记录。不代表诊断结果、动物福利成效、实时遥测或设备控制。")}</Text>
  </View>;
}
const styles = StyleSheet.create({
  shell: { marginTop: 16, borderWidth: 1, borderColor: '#375263', borderRadius: 14, padding: 16, backgroundColor: '#041523' },
  eyebrow: { color: '#4AF0E3', fontSize: 14, fontWeight: '800' },
  title: { color: '#F5FFFF', fontSize: 20, fontWeight: '800', marginTop: 8 },
  body: { color: '#B9D1DB', fontSize: 14, lineHeight: 21, marginTop: 8 },
  label: { color: '#8FE8E1', fontSize: 14, fontWeight: '800', marginTop: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  button: { borderWidth: 1, borderColor: '#375263', borderRadius: 8, backgroundColor: '#0B2748', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  active: { borderColor: '#4AF0E3', backgroundColor: '#123B47' },
  buttonText: { color: '#F5FFFF', fontWeight: '700', fontSize: 14 },
  panel: { marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: '#062A4E' }
});
