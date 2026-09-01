def get_risk_label(adjusted_risk_score: float) -> str:
    """
    Maps a numeric OMSR (Overall Mine Safety Rating) into a category based on the PDF.
    85–100: A (Excellent)
    70–84: B (Good)
    50–69: C (Average)
    35-49: D (Poor)
    Less than 35: E (Very poor)
    """
    if adjusted_risk_score >= 85:
        return "E (Very Poor)"
    elif adjusted_risk_score >= 70:
        return "D (Poor)"
    elif adjusted_risk_score >= 50:
        return "C (Average)"
    elif adjusted_risk_score >= 35:
        return "B (Good)"
    else:
        return "A (Excellent)"