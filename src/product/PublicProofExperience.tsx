import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SITE_URLS } from '../brand/urls';
import { SyntheticAquariumLab } from './SyntheticAquariumLab';

import { publicProofSteps as steps, publicProofStep } from './publicProofScenario';

export function PublicProofExperience() {
  const [step, setStep] = useState(0);
  const [missingOxygen, setMissingOxygen] = useState(false);
  const current = publicProofStep(step, missingOxygen);
  const advance = () => {
    if (step === steps.length - 1) { setMissingOxygen(false); setStep(0); }
    else setStep(value => Math.min(steps.length - 1, value + 1));
  };
  return <View style={styles.shell}>
    <View style={styles.brandBar}>
      <Text style={styles.brandName}>VELYQUA 维澜</Text>
      <Pressable accessibilityRole="link" accessibilityLabel="VELYQUA product website" style={styles.linkTarget} onPress={() => Linking.openURL(SITE_URLS.marketing)}><Text style={styles.brandLink}>Home ↗</Text></Pressable>
    </View>
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text style={styles.eyebrow}>EXPLORE THE IDEA · INTERACTIVE WALKTHROUGH</Text>
        <Text style={styles.title}>From a water test to a more informed decision.</Text>
        <Text style={styles.body}>Follow one fictional aquarium-care scenario. At Compare, try removing an oxygen measurement to see how missing evidence limits interpretation.</Text>
      </View>
      <View style={styles.badge}><Text style={styles.badgeText}>SYNTHETIC EXAMPLE</Text></View>
    </View>
    <View style={styles.steps}>{steps.map((item, index) => <Pressable key={item.label} onPress={() => setStep(index)} accessibilityRole="button" accessibilityState={{ selected: step === index }} style={[styles.step, step === index && styles.stepActive]}><Text style={[styles.stepText, step === index && styles.stepTextActive]}>{item.label}</Text></Pressable>)}</View>
    <View style={styles.scene}>
      <View style={styles.progressRow}><Text style={styles.sceneLabel}>SCENARIO {step + 1} OF {steps.length} · SIMULATED</Text><Text style={styles.progressText}>{Math.round((step + 1) / steps.length * 100)}%</Text></View>
      <View style={styles.progressTrack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{steps.map((item, index) => <View key={item.label} style={[styles.progressSegment, index <= step && styles.progressSegmentActive]} />)}</View>
      {step === 1 && <View style={styles.evidenceChoice}>
        <Text style={styles.choiceTitle}>Test the evidence boundary</Text>
        <Text style={styles.choiceBody}>Choose the fictional measurement availability. Neither option is a real reading or a livestock safety assessment.</Text>
        <View style={styles.choiceRow}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: !missingOxygen }} onPress={() => setMissingOxygen(false)} style={[styles.choiceButton, !missingOxygen && styles.choiceSelected]}><Text style={styles.choiceText}>Sample reading</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: missingOxygen }} onPress={() => setMissingOxygen(true)} style={[styles.choiceButton, missingOxygen && styles.choiceSelected]}><Text style={styles.choiceText}>Measurement unavailable</Text></Pressable>
        </View>
      </View>}
      <Text style={styles.sceneTitle} accessibilityRole="header" accessibilityLiveRegion="polite">{current.title}</Text>
      <Text style={styles.sceneBody}>{current.detail}</Text>
      <View style={styles.metrics}>
        <View style={styles.metric}><Text style={styles.metricLabel}>ILLUSTRATIVE DISSOLVED OXYGEN</Text><Text style={styles.metricValue}>{current.water}</Text></View>
        <View style={styles.metric}><Text style={styles.metricLabel}>ILLUSTRATIVE BEHAVIOUR</Text><Text style={styles.metricValue}>{current.behaviour}</Text></View>
      </View>
      <View style={styles.action}><Text style={styles.actionLabel}>KEEPER-LED NEXT STEP</Text><Text style={styles.actionText}>{current.action}</Text></View>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: step === 0 }} disabled={step === 0} onPress={() => setStep(value => Math.max(0, value - 1))} style={[styles.button, step === 0 && styles.disabled]}><Text style={styles.buttonText}>Previous</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={advance} style={styles.next}><Text style={styles.nextText}>{step === steps.length - 1 ? 'Replay journey ↺' : 'Continue →'}</Text></Pressable>
      </View>
    </View>
    <SyntheticAquariumLab />
    <View style={styles.boundary}><Text style={styles.boundaryTitle}>What is available today?</Text><Text style={styles.boundaryBody}>VELYQUA supports aquarium records, manual water tests, observations and care history. Camera-based behaviour analysis, individual-animal inference and automated intervention are not shipped capabilities. This walkthrough is educational and never writes fictional values into your aquarium records. The figures are not live telemetry, species-specific safety thresholds, diagnoses or proof of improved welfare.</Text><Pressable accessibilityRole="link" style={styles.linkTarget} onPress={() => Linking.openURL('https://github.com/AndrewLamSingapore/velyqua/blob/main/docs/ANIMAL_ENVIRONMENT_INTELLIGENCE.md')}><Text style={styles.link}>Explore the evidence-gated research roadmap ↗</Text></Pressable><Pressable accessibilityRole="link" style={styles.linkTarget} onPress={() => Linking.openURL(SITE_URLS.marketing)}><Text style={styles.link}>VELYQUA home ↗</Text></Pressable></View>
  </View>;
}

// Canonical VELYQUA brand tokens (shared with the marketing site):
// abyss #010A11, deep #041523, navy #062A4E, midnight #0B2748, teal #007F86,
// cyan #00BFC7, cyan-glow #4AF0E3, cyan-soft #8FE8E1, foam #F5FFFF,
// ink #EAF4F6, muted #7A96A8, line #12314B, amber #D79A24.
const styles = StyleSheet.create({
  shell: { backgroundColor: '#041523', borderRadius: 22, padding: 22, marginTop: 26, marginBottom: 12, borderWidth: 1, borderColor: '#12314B' },
  brandBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  brandName: { color: '#F5FFFF', fontSize: 15, fontWeight: '900', letterSpacing: 2 },
  brandLink: { color: '#4AF0E3', fontSize: 13, fontWeight: '800' },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, minWidth: 0, flexBasis: 210 },
  eyebrow: { color: '#4AF0E3', fontSize: 14, fontWeight: '900', letterSpacing: 1.5 },
  title: { color: '#F5FFFF', fontSize: 25, fontWeight: '900', lineHeight: 31, marginTop: 8 },
  body: { color: '#7A96A8', fontSize: 14, lineHeight: 21, marginTop: 8 },
  badge: { backgroundColor: '#12314B', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  badgeText: { color: '#D79A24', fontSize: 14, fontWeight: '900', letterSpacing: .5 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 20, marginBottom: 14 },
  step: { minHeight: 44, justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 11, backgroundColor: '#0B2748' },
  stepActive: { backgroundColor: '#4AF0E3' },
  stepText: { color: '#8FE8E1', fontWeight: '800', fontSize: 14 },
  stepTextActive: { color: '#010A11' },
  scene: { backgroundColor: '#061B2D', borderRadius: 17, padding: 20, borderWidth: 1, borderColor: '#12314B' },
  sceneLabel: { color: '#4AF0E3', fontSize: 14, fontWeight: '900', letterSpacing: 1.3 },
  progressRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  progressText: { color: '#8FE8E1', fontSize: 12, fontWeight: '700' },
  progressTrack: { flexDirection: 'row', gap: 5, marginTop: 10, marginBottom: 9 },
  progressSegment: { height: 4, flex: 1, borderRadius: 2, backgroundColor: '#12314B' },
  progressSegmentActive: { backgroundColor: '#4AF0E3' },
  evidenceChoice: { borderWidth: 1, borderColor: '#375263', borderRadius: 12, padding: 12, marginTop: 12, marginBottom: 5 },
  choiceTitle: { color: '#F5FFFF', fontWeight: '800', fontSize: 15 },
  choiceBody: { color: '#B9D1DB', lineHeight: 20, fontSize: 13, marginTop: 5 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  choiceButton: { flexGrow: 1, minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: '#375263', backgroundColor: '#0B2748', paddingHorizontal: 10, borderRadius: 8 },
  choiceSelected: { borderColor: '#4AF0E3', backgroundColor: '#123B47' },
  choiceText: { color: '#F5FFFF', fontSize: 13, fontWeight: '700' },
  sceneTitle: { color: '#F5FFFF', fontSize: 21, fontWeight: '900', marginTop: 8 },
  sceneBody: { color: '#B9D1DB', fontSize: 14, lineHeight: 21, marginTop: 9 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  metric: { flex: 1, flexBasis: 150, minWidth: 0, backgroundColor: '#062A4E', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#12314B' },
  metricLabel: { color: '#8FE8E1', fontSize: 14, fontWeight: '900', letterSpacing: .7 },
  metricValue: { color: '#F5FFFF', fontSize: 19, fontWeight: '900', marginTop: 8 },
  action: { backgroundColor: '#062A4E', padding: 14, borderRadius: 12, marginTop: 12 },
  actionLabel: { color: '#4AF0E3', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  actionText: { color: '#EAF4F6', fontSize: 14, fontWeight: '700', lineHeight: 21, marginTop: 5 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginTop: 18 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, backgroundColor: '#0B2748' },
  disabled: { opacity: .45 },
  buttonText: { color: '#F5FFFF', fontWeight: '800' },
  next: { minHeight: 44, justifyContent: 'center', backgroundColor: '#4AF0E3', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10 },
  nextText: { color: '#010A11', fontWeight: '900' },
  boundary: { paddingTop: 17 },
  boundaryTitle: { color: '#F5FFFF', fontSize: 15, fontWeight: '900' },
  boundaryBody: { color: '#7A96A8', fontSize: 14, lineHeight: 20, marginTop: 6 },
  linkTarget: { minHeight: 44, justifyContent: 'center' },
  link: { color: '#4AF0E3', fontSize: 14, fontWeight: '900', marginTop: 6 }
});
