# Experimental ammonia speciation — calculation candidate v0.1.0

Source baseline: app main 164aa55e4cf96dba15d57760b190bd72aa2f80de. Independent of concern-triage PR #138. Date: 2 December 2026.

## Scientific references
- Emerson, Russo, Lund and Thurston (1975), Aqueous Ammonia Equilibrium Calculations: Effect of pH and Temperature, DOI 10.1139/f75-274.
- US EPA (2013), Aquatic Life Ambient Water Quality Criteria for Ammonia—Freshwater, chemical speciation section: https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100IKWL.TXT
- US EPA (1979), Aqueous Ammonia Equilibrium Tabulation of Percent Un-Ionized Ammonia, section II: https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=30000I7U.TXT
- UF/IFAS FA031, Ammonia in Aquatic Systems, Table 1: https://ask.ifas.ufl.edu/publication/FA031

pKa = 0.09018 + 2729.92/(273.2 + temperature Celsius); fraction NH3 = 1/(1+10^(pKa-pH)). Restrict the research implementation to the published EPA zero-salinity reference table domain (0–40 C, pH 5–12). These bounds are a model domain, NOT safe husbandry ranges. Ionic strength can change the equilibrium; do not use for saline/unknown water or claim correction for very hard water.

Explicit input conventions: total ammonia as mg N/L or as mg NH3 equivalent/L; conversion ratio 17.031/14.007. Plain mg/L, free NH3, ppm, undocumented historical ammonia and unknown reporting conventions cannot be inferred. Report NH3-N and molecular NH3 separately. No toxicity threshold or treatment rule.

## Engineering gate
All observations must be from the same explicitly identified tank, confirmed, valid quality, dated using canonical UTC ISO timestamps, with method and unique IDs. The caller supplies an explicit clock and research age/skew policy; no default or approved production timing thresholds. Unit tests use illustrative 60-minute/5-minute windows, not scientific recommendations. Preserve the raw input snapshot, policy, model revision and timestamps in the returned estimate; no record persistence or modification. No confidence interval has been validated. No automatic evidence selection, no inference of ammonia persistence, no integration with Aqua Now, no live sensor claims. The separate synthetic preview consumes the calculator without reading or writing aquarium data.

## Acceptance still required
Independent aquatic-science review, measurement reporting-convention capture, approved synchronization and freshness policy, uncertainty propagation, prospective reference-water comparison with non-harmful sampling, reproducible evaluation of false alarms/misses and validation of any care rules. No deliberate harmful exposure. Production integration requires reviewed gates; no Vercel work.

## Scientific preview candidate
The collapsed home-page experiment uses only fictional preset observations, explicit total-ammonia mass conventions, and deliberately unavailable or misaligned evidence branches. The selected numeric concentration is held constant when changing the convention, so the mass basis changes its meaning; this is not a unit conversion UI. Reset clears temporary state. No automatic input capture, historical analysis, validated uncertainty bounds or integration with the safety decision engine. Browser coverage exercises keyboard activation, 44px touch targets, narrow/tablet/desktop layouts, removal of output when evidence is unavailable, and unchanged guest history.

## Conditional sensitivity candidate v0.1.0
The deterministic interval module evaluates the lower and upper corners of a supplied rectangular input domain. In the implemented equation pKa decreases with Celsius, fraction increases with pH and temperature, and concentration increases with nonnegative TAN. Therefore these two corners bound the model over that box (subject to floating-point rounding), not the actual physical system. Bounds must enclose the nominal values, use matching mass convention/units, and remain in the model domain. Missing bounds, rejected nominal evidence, or invalid bounds produce no range; no silent clamping in the domain function. The synthetic UI explicitly uses a nonnegative TAN lower endpoint and fictional narrow/wide absolute deviations. These are not instrument specifications or calibrated uncertainty. No confidence level, probability, independent error assumption, model discrepancy, time evolution, or biological risk is inferred. Real measurement accuracy, systematic bias, model applicability and calibration still require review. Tests exercise every corner, nominal containment, zero width, invalid bounds, rejected evidence and reporting-convention equivalence; browser tests verify range disappearance and reset.

## Research provenance adapter
See [AMMONIA_RESEARCH_RECORDS.md](AMMONIA_RESEARCH_RECORDS.md). A local experimental adapter requires explicit physical-reference assertions and method, verification, raw-record and time provenance before nominal calculation. References are not authenticated; fixtures exercise structure only. Bounds remain optional and no default accuracy is assumed. The canonical Observation specification and current storage are unchanged.

## Reference agreement evaluation
See [AMMONIA_EXPERIMENTAL_VALIDATION.md](AMMONIA_EXPERIMENTAL_VALIDATION.md). An offline session evaluator compares provenance-qualified estimates to asserted independent molecular NH3 references with explicit timing and exclusion checks; reports error metrics and conditional range inclusion without treating them as prediction accuracy. A separate standard-check residual comparison records change without claiming calibration acceptance. All tests are fictional; real reference and prospective fusion evidence remain outstanding.
