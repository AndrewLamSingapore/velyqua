# Synthetic interval calibration experiment — candidate

The existing MVE-002 thermal protocol reported 66.7% empirical coverage for its nominal interval in one synthetic evaluation. This is motivation, not a claim that the present experiment fixes the TypeScript forecast.

This isolated Python teaching experiment uses split-conformal absolute residuals. For n calibration residuals and predeclared miscoverage alpha, sort absolute residuals and select the ceil((n+1)(1-alpha))-th order statistic. If the rank exceeds n, abstain rather than report a finite interval. The method's marginal coverage guarantee requires exchangeability between calibration and future residuals; it is not a conditional coverage or animal-safety guarantee.

The fixed experiment uses 100 independent fictional calibration residuals and three disjoint held-out streams of 300 each: matched distribution, doubled variance and shifted mean. The fixed radius of 1 degree is an illustrative comparator, NOT the owning thermal twin. The alpha is 0.10, selected for this teaching demonstration. Report both interval width and coverage for every family; do not tune thresholds after observing results. The simulated distribution shifts intentionally challenge exchangeability.

Run locally:
```sh
python3 scripts/synthetic_interval_calibration.py
python3 -m unittest discover -s scripts -p test_synthetic_interval_calibration.py -v
```

Next research gate: preregister a separate chronological, window-level experiment using the owning thermal twin's archived or synthetic predictions, disjoint calibration and test windows, and matched availability, coverage and width metrics. Existing MVE-002 and temperature-reference qualification remain authoritative for their own scopes. No actual aquarium readings, calibrated sensor data, health advice, diagnosis, actuator integration, cloud calls or deployment changes. This is not an accepted production method or an improved biological outcome.
