#!/usr/bin/env python3
"""Pure-stdlib ed25519 (RFC 8032) for release signing. No dependencies.

Usage:
  python3 scripts/ed25519.py keygen            -> prints base64 seed (SECRET) and base64 public key
  python3 scripts/ed25519.py pubkey <seed_b64> -> prints base64 public key
  python3 scripts/ed25519.py test              -> RFC 8032 test vectors

The SECRET seed goes ONLY into CI secrets of the private repo (or offline).
The public key goes into src-tauri/keys/updater.pub (base64, single line).
Rust (ed25519-dalek) verifies what this module signs; both follow RFC 8032.
"""
import base64
import hashlib
import os
import sys

P = 2**255 - 19
L = 2**252 + 27742317777372353535851937790883648493
D = (-121665 * pow(121666, P - 2, P)) % P
I = pow(2, (P - 1) // 4, P)


def xrecover(y):
    xx = (y * y - 1) * pow(D * y * y + 1, P - 2, P)
    x = pow(xx, (P + 3) // 8, P)
    if (x * x - xx) % P != 0:
        x = (x * I) % P
    if x % 2 != 0:
        x = P - x
    return x


BY = (4 * pow(5, P - 2, P)) % P
BX = xrecover(BY)
B = (BX, BY, 1, (BX * BY) % P)
IDENT = (0, 1, 1, 0)


def edwards_add(p, q):
    x1, y1, z1, t1 = p
    x2, y2, z2, t2 = q
    a = (y1 - x1) * (y2 - x2) % P
    b = (y1 + x1) * (y2 + x2) % P
    c = 2 * t1 * t2 * D % P
    dd = 2 * z1 * z2 % P
    e, f, g, h = b - a, dd - c, dd + c, b + a
    return (e * f % P, g * h % P, f * g % P, e * h % P)


def scalarmult(p, e):
    q = IDENT
    while e > 0:
        if e & 1:
            q = edwards_add(q, p)
        p = edwards_add(p, p)
        e >>= 1
    return q


def encodepoint(p):
    x, y, z, _ = p
    zi = pow(z, P - 2, P)
    x = (x * zi) % P
    y = (y * zi) % P
    return int.to_bytes(y | ((x & 1) << 255), 32, "little")


def decodepoint(s):
    y = int.from_bytes(s, "little") & ((1 << 255) - 1)
    x = xrecover(y)
    if x & 1 != (s[31] >> 7):
        x = P - x
    pt = (x, y, 1, x * y % P)
    return pt


def h(m):
    return hashlib.sha512(m).digest()


def hint(m):
    return int.from_bytes(h(m), "little") % L


def publickey(seed):
    a = int.from_bytes(h(seed)[:32], "little")
    a &= (1 << 254) - 8
    a |= 1 << 254
    return encodepoint(scalarmult(B, a))


def signature(msg, seed, pub=None):
    if pub is None:
        pub = publickey(seed)
    hh = h(seed)
    a = int.from_bytes(hh[:32], "little")
    a &= (1 << 254) - 8
    a |= 1 << 254
    r = hint(hh[32:] + msg)
    R = encodepoint(scalarmult(B, r))
    k = hint(R + pub + msg)
    S = (r + k * a) % L
    return R + int.to_bytes(S, 32, "little")


def checkvalid(sig, msg, pub):
    if len(sig) != 64 or len(pub) != 32:
        return False
    R = decodepoint(sig[:32])
    A = decodepoint(pub)
    S = int.from_bytes(sig[32:], "little")
    if S >= L:
        return False
    k = hint(sig[:32] + pub + msg)
    left = scalarmult(B, S)
    right = edwards_add(R, scalarmult(A, k))
    return encodepoint(left) == encodepoint(right)


def keygen():
    seed = os.urandom(32)
    pub = publickey(seed)
    print("SECRET_SEED_B64=" + base64.b64encode(seed).decode())
    print("PUBLIC_KEY_B64=" + base64.b64encode(pub).decode())
    print("# Keep SECRET_SEED_B64 in CI secrets / offline. Put PUBLIC_KEY_B64 in src-tauri/keys/updater.pub")


def test():
    # RFC 8032 section 7.1 test vector 1
    seed = bytes.fromhex("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
    pub = bytes.fromhex("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a")
    msg = b""
    sig = bytes.fromhex(
        "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155"
        "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"
    )
    assert publickey(seed) == pub, "pubkey mismatch"
    assert signature(msg, seed, pub) == sig, "signature mismatch"
    assert checkvalid(sig, msg, pub), "verify failed"
    assert not checkvalid(sig, b"tampered", pub), "tamper not detected"
    # vector 2 (one-byte message)
    seed2 = bytes.fromhex("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb")
    pub2 = bytes.fromhex("3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c")
    msg2 = bytes.fromhex("72")
    sig2 = bytes.fromhex(
        "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da"
        "085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00"
    )
    assert publickey(seed2) == pub2
    assert signature(msg2, seed2, pub2) == sig2
    assert checkvalid(sig2, msg2, pub2)
    print("ed25519 RFC 8032 vectors: OK")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "test"
    if cmd == "keygen":
        keygen()
    elif cmd == "pubkey":
        print(base64.b64encode(publickey(base64.b64decode(sys.argv[2]))).decode())
    elif cmd == "test":
        test()
    else:
        sys.exit("unknown command: " + cmd)
