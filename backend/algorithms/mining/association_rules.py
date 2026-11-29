from itertools import combinations


def generate_rules(counts, total, min_confidence=0.5, min_lift=1.0, limit=100):
    if not 0 <= min_confidence <= 1 or min_lift < 0 or limit < 1:
        raise ValueError("Invalid rule thresholds")
    rules = []
    if not total:
        return rules
    for union, count in counts.items():
        for size in range(1, len(union)):
            for subset in combinations(sorted(union), size):
                a = frozenset(subset)
                b = union - a
                ca, cb = counts.get(a, 0), counts.get(b, 0)
                if not ca or not cb:
                    continue
                confidence = count / ca
                lift = confidence / (cb / total)
                if confidence >= min_confidence and lift >= min_lift:
                    rules.append(
                        dict(
                            antecedent=sorted(a),
                            consequent=sorted(b),
                            support=count / total,
                            confidence=confidence,
                            lift=lift,
                            count=count,
                        )
                    )
    return sorted(rules, key=lambda r: (-r["lift"], -r["confidence"], r["antecedent"]))[:limit]
