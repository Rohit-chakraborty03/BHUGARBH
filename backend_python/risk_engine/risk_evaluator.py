def get_risk_label(adjusted_risk_score: float) -> str:
    """
    Maps a numeric adjusted_risk_score into a Low/Medium/High category.

    NOTE: risk_evaluator.py was empty in the repo, so these cutoffs are
    reasonable defaults, not something recovered from existing logic.
    Adjust the two thresholds below if your team wants different boundaries.
    """
    if adjusted_risk_score >= 3:
        return "High"
    elif adjusted_risk_score >= 1.5:
        return "Medium"
    else:
        return "Low"