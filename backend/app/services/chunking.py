from collections.abc import Iterator


def split(text: str, size: int = 800, overlap: int = 150) -> Iterator[str]:
    def boundary(block: str, separators: list[str]) -> int:
        if not separators:
            return len(block)
        sep = separators[0]
        pos = block.rfind(sep, size // 2)
        return pos + len(sep) if pos >= 0 else boundary(block, separators[1:])

    start = 0
    while start < len(text):
        block = text[start : start + size]
        last = start + size >= len(text)
        end = len(block) if last else boundary(block, ["\n\n", "\n", ". ", " "])
        if part := block[:end].strip():
            yield part
        if last:
            break
        start += end - overlap
