"""Linked-header FP-tree and weighted conditional pattern bases."""

from collections import Counter
from .common import execute


class Node:
    __slots__ = ("item", "count", "parent", "children", "link")

    def __init__(self, item=None, parent=None):
        self.item, self.parent, self.count = item, parent, 0
        self.children, self.link = {}, None


def _run(tx, threshold, max_size, emit, stats, control):
    stats.update(tree_nodes=0, conditional_trees=0)

    def build(paths):
        frequencies = Counter()
        for path, weight in paths:
            control.check()
            for item in path:
                frequencies[item] += weight
        frequencies = {i: c for i, c in frequencies.items() if c >= threshold}
        root, headers, tails = Node(), {}, {}
        for path, weight in paths:
            node = root
            for item in sorted((i for i in path if i in frequencies), key=lambda i: (-frequencies[i], i)):
                control.check()
                if item not in node.children:
                    child = Node(item, node)
                    node.children[item] = child
                    stats["tree_nodes"] += 1
                    if item in tails:
                        tails[item].link = child
                    else:
                        headers[item] = child
                    tails[item] = child
                node = node.children[item]
                node.count += weight
        return headers, frequencies

    def extract(paths, prefix):
        headers, frequencies = build(paths)
        for item in sorted(frequencies, key=lambda i: (frequencies[i], i)):
            pattern = prefix + (item,)
            emit(pattern, frequencies[item])
            if max_size is not None and len(pattern) >= max_size:
                continue
            bases, node = [], headers[item]
            while node is not None:
                control.check()
                path, parent = [], node.parent
                while parent and parent.item is not None:
                    path.append(parent.item)
                    parent = parent.parent
                if path:
                    bases.append((path, node.count))
                node = node.link
            if bases:
                stats["conditional_trees"] += 1
                extract(bases, pattern)

    extract([(t, 1) for t in tx], ())


def mine(transactions, min_support, max_itemset_size=3, control=None):
    return execute(_run, transactions, min_support, max_itemset_size, control)
