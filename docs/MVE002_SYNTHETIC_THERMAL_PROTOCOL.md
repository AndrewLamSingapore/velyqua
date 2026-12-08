# GENESIS MVE-002 — synthetic thermal benchmark / 合成温度预测基准

Status: candidate offline experiment, not validated physical performance.

## Locked protocol
- 30 independent 24-hour fictional windows (not a continuous 30-day biological simulation). Six scenario families, five each: stable, rising temperature, transient spike, recovery, sensor outage, sensor bias.
- Development seed 731 and evaluation seed 20261207, fixed rule revisions before evaluation. No fitting or optimization; this is a deterministic forecast benchmark, not a trained AI model.
- Synthetic event label: first latent fictional temperature at or above 28 °C; this marker has no husbandry or welfare authority. Label released after window. Periodic sample every six hours; hourly sensor. Both comparators receive identical periodic records. All arms have the same hourly decision opportunities.
- A: latest periodic threshold. B: current hourly threshold plus periodic warning. C: B plus existing two-hour thermal forecast on complete seven-sample history. Missing or currently conflicting sensor data abstains unless periodic evidence already triggers warning. No future measurements or latent labels supplied to decisions.
- Score with the existing matched-window evaluator: detections at/before onset, false alarms, misses, unavailable windows, lead time, paired gains. Separately report two-hour MAE and empirical interval coverage on available forecasts; these are conditional on coverage.
- No superiority assertion: retain negative results. Explicitly report availability. No production credentials, live tank, data writes or external model calls.
- Limitations: scripted synthetic dynamics, arbitrary event marker and noise, no validated biology, no multimodal fusion, no independent physical evidence. The interval is not calibrated by this experiment. Next candidate: frozen held-out multivariate scenarios, ablation and leakage tests; avoid expanding hardware or autonomous actuation.

中文：仅使用虚构温度序列，对比定期检测、连续阈值和现有温度预测。所有结果明确标记为合成，不构成真实水族护理建议或动物福利验证。

## Observed v1 and preregistered guarded v2 candidate (7 December 2026)
Original evaluation seed 20261207: 15 positive/15 negative windows. Periodic 2 detected, 13 missed, 0 false alarms; threshold 11 detected, 4 positive unavailable, 5 false alarms; forecast 11 detected, 4 positive unavailable, 6 false alarms, 9 negative unavailable, mean detected lead 0.818 h; 435/690 forecasts, MAE 0.811 °C, nominal interval empirical coverage 66.7%. This is not superiority or calibration evidence. Run 47723965622 verify job 146317813057.
Guarded v2 uses persistent sensor disagreement until a valid contemporaneous reference clears it, retains threshold output when forecast unavailable, and requires the lower interval bound to exceed the fictional marker for forecast-only alerts. These rules are hypotheses, not tuned thresholds or safety guarantees. Compare both versions using new fixed seed 20261208; preserve the original evaluation and report abstentions, false alarms, coverage and lead. The v2 candidate has no guaranteed improvement and must not be promoted simply because one metric improves. No production change.
