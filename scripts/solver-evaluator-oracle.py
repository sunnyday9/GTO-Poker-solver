"""Independently evaluate saved seven-card samples with Counter + five-card combinations."""
from collections import Counter
from itertools import combinations
from pathlib import Path
import json


def five(hand: tuple[int, ...]) -> tuple[int, ...]:
    ranks = [c // 4 + 2 for c in hand]
    groups = sorted(((count, rank) for rank, count in Counter(ranks).items()), reverse=True)
    unique = sorted(set(ranks), reverse=True)
    high = 5 if unique == [14, 5, 4, 3, 2] else unique[0] if len(unique) == 5 and unique[0] - unique[-1] == 4 else 0
    flush = len({c % 4 for c in hand}) == 1
    if flush and high:
        return 8, high
    counts = [count for count, _ in groups]
    ordered = tuple(rank for _, rank in groups)
    if counts == [4, 1]:
        return (7,) + ordered
    if counts == [3, 2]:
        return (6,) + ordered
    if flush:
        return (5,) + tuple(sorted(ranks, reverse=True))
    if high:
        return 4, high
    if counts[0] == 3:
        return (3,) + ordered
    if counts[:2] == [2, 2]:
        return (2,) + ordered
    if counts[0] == 2:
        return (1,) + ordered
    return (0,) + tuple(sorted(ranks, reverse=True))


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    data = json.loads((root / "output/solver/evaluator-verification.json").read_text(encoding="utf-8"))
    for sample in data["oracleSamples"]:
        result = max(five(combo) for combo in combinations(sample["cards"], 5))
        padded = result + (0,) * (6 - len(result))
        encoded = 0
        for digit in padded:
            encoded = encoded * 15 + digit
        if encoded != sample["score"]:
            raise AssertionError(f"Independent evaluator mismatch: {sample['cards']}: {encoded} != {sample['score']}")
    report = {"status": "passed", "samples": len(data["oracleSamples"]), "method": "independent Python Counter/five-card-combination oracle"}
    (root / "output/solver/python-evaluator-oracle.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report))


if __name__ == "__main__":
    main()
