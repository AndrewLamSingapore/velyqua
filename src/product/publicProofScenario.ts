export const publicProofSteps = [
  { label: '1 · Observe', title: 'Start with an observation', detail: 'A keeper records an initial observation. One observation alone does not establish a cause.', water: '7.2 mg/L', behaviour: '9% surface occupancy', action: 'Record a dated observation and check the context.' },
  { label: '2 · Compare', title: 'Look for a change, not a diagnosis', detail: 'In this fictional example, dissolved oxygen is lower and surface occupancy is higher. Both numbers are illustrative, not sensor readings.', water: '6.7 mg/L', behaviour: '26% surface occupancy', action: 'Verify the measurement, equipment and other possible explanations.' },
  { label: '3 · Respond', title: 'Document the keeper’s decision', detail: 'The keeper inspects aeration and records an intervention. VELYQUA does not autonomously adjust equipment or prescribe treatment.', water: 'Pending retest', behaviour: 'Pending follow-up', action: 'Log the care event and schedule a follow-up observation.' },
  { label: '4 · Learn', title: 'Check what happened afterward', detail: 'Follow-up evidence would be needed to understand the outcome. A coincident change is not proof of cause or improved welfare.', water: 'No follow-up supplied', behaviour: 'No outcome inferred', action: 'Compare observations over time; leave conclusions open until verified.' }
];

export function publicProofStep(index: number, missingOxygen: boolean) {
  const current = publicProofSteps[index] ?? publicProofSteps[0]!;
  if (index !== 1 || !missingOxygen) return current;
  return {
    ...current,
    title: 'A missing measurement changes the question',
    detail: 'In this fictional example, the keeper observes more time near the surface, but there is no usable dissolved oxygen measurement. The behaviour alone cannot establish oxygen levels or a cause.',
    water: 'Unavailable',
    action: 'Do not infer an oxygen value. Check the fish and equipment, verify the measurement if possible, and do not delay necessary care.'
  };
}
