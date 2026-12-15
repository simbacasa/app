"""Draw the seven original 32 px SimbaCasa profile sprites."""
from pathlib import Path
import struct
import zlib

SIZE = 32
SEAFOAM = (168, 205, 192)
PETROL = (3, 61, 62)
AMBER = (255, 180, 51)
CREAM = (255, 240, 210)
EAR = (174, 108, 38)
TEAL = (91, 158, 148)
SCARF = (190, 97, 60)
DESTINATION = Path(__file__).resolve().parents[1] / "public" / "avatars" / "lions"


def draw(variant):
    pixels = [[SEAFOAM] * SIZE for _ in range(SIZE)]

    def rect(left, top, right, bottom, colour):
        for y in range(top, bottom):
            pixels[y][left:right] = [colour] * (right - left)

    def tiers(rows, colour):
        for top, bottom, left, right in rows:
            rect(left, top, right, bottom, colour)

    # Trapezoidal shoulders, rounded face and two squared-off ears.
    tiers([(25, 27, 11, 21), (27, 29, 9, 23), (29, 32, 7, 25)], PETROL)
    tiers([(25, 28, 12, 20), (28, 30, 10, 22), (30, 32, 9, 23)], AMBER)
    rect(14, 26, 18, 30, CREAM)
    for left in (3, 23):
        rect(left + 1, 10, left + 5, 11, PETROL)
        rect(left, 11, left + 6, 18, PETROL)
        rect(left + 1, 18, left + 5, 20, PETROL)
        rect(left + 1, 12, left + 5, 18, AMBER)
        rect(left + 2, 13, left + 4, 17, EAR)
    tiers([(7, 8, 12, 20), (8, 10, 9, 23), (10, 12, 8, 24), (12, 20, 7, 25),
           (20, 22, 8, 24), (22, 24, 9, 23), (24, 26, 11, 21)], PETROL)
    tiers([(8, 9, 13, 19), (9, 11, 10, 22), (11, 13, 9, 23), (13, 20, 8, 24),
           (20, 22, 9, 23), (22, 24, 11, 21), (24, 25, 12, 20)], AMBER)
    rect(12, 21, 20, 24, CREAM)
    rect(13, 24, 19, 25, CREAM)
    rect(15, 19, 17, 21, PETROL)

    if variant == "relaxed":
        for x in (11, 18):
            rect(x, 16, x + 3, 17, PETROL)
    elif variant == "sunglasses":
        rect(8, 14, 24, 15, PETROL)
        for x in (9, 17):
            rect(x, 15, x + 6, 17, PETROL)
            rect(x + 1, 17, x + 5, 18, PETROL)
    else:
        for x in (12, 19):
            rect(x, 15, x + 2, 17, PETROL)

    if variant == "headphones":
        tiers([(5, 6, 11, 21), (6, 7, 9, 23), (7, 8, 8, 24), (8, 10, 7, 25),
               (10, 13, 6, 9), (10, 13, 23, 26)], PETROL)
        tiers([(6, 7, 11, 21), (7, 8, 9, 11), (7, 8, 21, 23), (8, 10, 8, 9),
               (8, 10, 23, 24), (10, 12, 7, 8), (10, 12, 24, 25)], CREAM)
        for left in (3, 24):
            rect(left + 1, 12, left + 4, 13, PETROL)
            rect(left, 13, left + 5, 20, PETROL)
            rect(left + 1, 20, left + 4, 21, PETROL)
            rect(left + 1, 14, left + 4, 19, CREAM)
    elif variant == "bucket-hat":
        tiers([(6, 7, 11, 21), (7, 8, 10, 22), (8, 11, 9, 23), (11, 13, 7, 25),
               (13, 15, 5, 27)], PETROL)
        tiers([(7, 8, 11, 21), (8, 11, 10, 22), (12, 13, 8, 24),
               (13, 14, 6, 26)], TEAL)
        for x in (12, 19):
            rect(x, 16, x + 2, 18, PETROL)
    elif variant == "scarf":
        tiers([(25, 28, 10, 22), (28, 29, 11, 21), (29, 30, 13, 20), (30, 32, 14, 19)], PETROL)
        tiers([(26, 28, 11, 21), (28, 29, 13, 20), (29, 30, 14, 19), (30, 31, 15, 18)], SCARF)
    elif variant == "round-glasses":
        rect(8, 15, 10, 16, PETROL)
        rect(15, 15, 17, 16, PETROL)
        rect(22, 15, 24, 16, PETROL)
        for x in (10, 17):
            rect(x + 1, 13, x + 5, 19, PETROL)
            rect(x, 14, x + 6, 18, PETROL)
            rect(x + 1, 14, x + 5, 18, CREAM)
            rect(x + 2, 15, x + 4, 17, PETROL)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    raster = b"".join(b"\0" + bytes(channel for colour in row for channel in colour) for row in pixels)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raster, 9)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    DESTINATION.mkdir(parents=True, exist_ok=True)
    for lion in ("classic", "relaxed", "sunglasses", "headphones", "bucket-hat", "scarf", "round-glasses"):
        (DESTINATION / f"{lion}.png").write_bytes(draw(lion))
