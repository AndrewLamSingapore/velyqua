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
        <Text style={styles.body}>Start with a fictional water test. Select Compare and remove an oxygen reading to see why missing evidence changes the guidance. Then explore Respond and Learn.</Text>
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
// ORQEVIA public walkthrough chrome; retain aquatic warning and domain tokens.
const styles = StyleSheet.create({
  shell: { backgroundColor: '#000000', borderRadius: 22, padding: 22, marginTop: 26, marginBottom: 12, borderWidth: 1, borderColor: '#303030' },
  brandBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 },
  brandName: { color: '#FFFFFF', fontSize: 15, fontWeight: '900', letterSpacing: 2 },
  brandLink: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, minWidth: 0, flexBasis: 210 },
  eyebrow: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', letterSpacing: 1.5 },
  title: { color: '#FFFFFF', fontSize: 25, fontWeight: '900', lineHeight: 31, marginTop: 8 },
  body: { color: '#B3B3B3', fontSize: 16, lineHeight: 24, marginTop: 8 },
  badge: { backgroundColor: '#303030', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  badgeText: { color: '#D79A24', fontSize: 14, fontWeight: '900', letterSpacing: .5 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 20, marginBottom: 14 },
  step: { borderWidth: 1, borderColor: '#777777', minHeight: 44, justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 11, backgroundColor: '#0B0B0B' },
  stepActive: { backgroundColor: '#FFFFFF' },
  stepText: { color: '#B3B3B3', fontWeight: '800', fontSize: 16 },
  stepTextActive: { color: '#000000' },
  scene: { backgroundColor: '#0B0B0B', borderRadius: 17, padding: 20, borderWidth: 1, borderColor: '#303030' },
  sceneLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', letterSpacing: 1.3 },
  progressRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  progressText: { color: '#B3B3B3', fontSize: 14, fontWeight: '700' },
  progressTrack: { flexDirection: 'row', gap: 5, marginTop: 10, marginBottom: 9 },
  progressSegment: { height: 4, flex: 1, borderRadius: 2, backgroundColor: '#303030' },
  progressSegmentActive: { backgroundColor: '#FFFFFF' },
  evidenceChoice: { borderWidth: 1, borderColor: '#777777', borderRadius: 12, padding: 12, marginTop: 12, marginBottom: 5 },
  choiceTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  choiceBody: { color: '#B3B3B3', lineHeight: 24, fontSize: 16, marginTop: 5 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  choiceButton: { flexGrow: 1, minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: '#777777', backgroundColor: '#0B0B0B', paddingHorizontal: 10, borderRadius: 8 },
  choiceSelected: { borderColor: '#FFFFFF', backgroundColor: '#1A1A1A' },
  choiceText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  sceneTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '900', marginTop: 8 },
  sceneBody: { color: '#B3B3B3', fontSize: 16, lineHeight: 24, marginTop: 9 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  metric: { flex: 1, flexBasis: 150, minWidth: 0, backgroundColor: '#1A1A1A', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#303030' },
  metricLabel: { color: '#B3B3B3', fontSize: 14, fontWeight: '900', letterSpacing: .7 },
  metricValue: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', marginTop: 8 },
  action: { backgroundColor: '#1A1A1A', padding: 14, borderRadius: 12, marginTop: 12 },
  actionLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  actionText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', lineHeight: 21, marginTop: 5 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginTop: 18 },
  button: { borderWidth: 1, borderColor: '#777777', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, backgroundColor: '#0B0B0B' },
  disabled: { opacity: .45 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  next: { minHeight: 44, justifyContent: 'center', backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10 },
  nextText: { color: '#000000', fontSize: 16, fontWeight: '900' },
  boundary: { paddingTop: 17 },
  boundaryTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  boundaryBody: { color: '#B3B3B3', fontSize: 16, lineHeight: 24, marginTop: 6 },
  linkTarget: { minHeight: 44, justifyContent: 'center' },
  link: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', marginTop: 6 }
});
