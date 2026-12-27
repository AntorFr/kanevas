//! Fingerprints of the drawing (AD-aspects-reliefs-1): one body per type, plus bodies that carry the keys of the
//! passes the aspects-reliefs slice touched. They move only with `VERSION_RENDU`. The nebula, the belt, the field and
//! the anomaly keep the hashes taken from the code of version 2; the six planet types, the stars and the comet were
//! taken again at version 4 (carte-allure), when they became the reference's photographic painting (AD-carte-1). They are the SHA-256 of the RGBA bytes at 64 px.
use coeur::rendu::*;
use serde_json::json;

fn sha256(data: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
        0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
        0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
        0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut h: [u32; 8] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    let mut m = data.to_vec();
    m.push(0x80);
    while m.len() % 64 != 56 {
        m.push(0);
    }
    m.extend_from_slice(&((data.len() as u64) * 8).to_be_bytes());
    for bloc in m.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([bloc[4 * i], bloc[4 * i + 1], bloc[4 * i + 2], bloc[4 * i + 3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let mut v = h;
        for i in 0..64 {
            let s1 = v[4].rotate_right(6) ^ v[4].rotate_right(11) ^ v[4].rotate_right(25);
            let ch = (v[4] & v[5]) ^ (!v[4] & v[6]);
            let t1 = v[7].wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = v[0].rotate_right(2) ^ v[0].rotate_right(13) ^ v[0].rotate_right(22);
            let maj = (v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]);
            let t2 = s0.wrapping_add(maj);
            v = [t1.wrapping_add(t2), v[0], v[1], v[2], v[3].wrapping_add(t1), v[4], v[5], v[6]];
        }
        for i in 0..8 {
            h[i] = h[i].wrapping_add(v[i]);
        }
    }
    h.iter().map(|x| format!("{x:08x}")).collect()
}

#[test]
fn sha256_de_reference() {
    assert_eq!(sha256(b"abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
}

fn corps() -> Vec<(String, String)> {
    let mut v: Vec<(String, String)> = types().iter().map(|t| (t.to_string(), json!({ "type": t }).to_string())).collect();
    let mut plus = |nom: &str, t: &str, a: serde_json::Value| v.push((nom.to_string(), json!({ "type": t, "aspect": a }).to_string()));
    plus("tellurique nuages 1 halo 1 calottes", "tellurique", json!({ "nuages": 1.0, "halo": 1.0, "calottes": 0.6, "turbulence": 1.5 }));
    plus("tellurique mer 0.8 bord 1", "tellurique", json!({ "mer": 0.8, "bord": 1.0, "relief": 1.0, "brume": "#88aaff" }));
    plus("verrouillee nuages 0.5 halo 0.6", "verrouillee", json!({ "nuages": 0.5, "halo": 0.6 }));
    plus("glace halo 0.5", "glace", json!({ "halo": 0.5, "fissures": 0.6 }));
    plus("gazeuse tempete tache anneau", "gazeuse", json!({ "tempete": 0.8, "tache": { "latitude": 0.3 }, "anneau": { "opacite": 0.6 }, "halo": 0.5 }));
    plus("gazeuse bandes_couleurs", "gazeuse", json!({ "bandes_couleurs": ["#aa5522", "#ffddaa"], "turbulence": 0.4 }));
    v
}

/// `cle<TAB>sha` per body, in the order of `corps()`.
const EMPREINTES: &str = "\
naine_rouge	85f1f4990f8409b032139a723f59fa661b4d12d6886872c61aa50276e02ceee6\n\
orange	54c8487a3956b9a9461783ba32e56bdee540b2a09e3426216aa02db13398aae2\n\
jaune_orange	29c907d800c41d05d6019fbb8ff44ab80ebb2e6211ce23f12cd3a87e6050ae7f\n\
jaune	e87b42e2610b32f229d9c1255d22edb175ab6cd39199aea535ad2f1028282418\n\
jaune_vert	bf1e1ef3ffc002398118bdb9dfca4da8918b208ff28c857ca67a317d0d34dc1a\n\
blanche	50bbec047a0c1b972b2f20493d6e7894efd41a8ab6337581ce8804a9ef7defae\n\
geante_rouge	7dabe8dea7095a7d4ea1aee49c27f5c0cab29127d7bbdf83eb7345fb233ee86e\n\
naine_blanche	5035395d2490660ca0c6f619402233d368bde359f74738dca9571c9eceee9801\n\
geante_bleue	89a6f95ceae2843bac6e5254fc4682f716a36a1e9cf8057fb26403451259ea87\n\
etoile	51ba65b49b5bf54709ffb6928a34a144b09a226e003f97475aea0d860bbb2d9a\n\
tellurique	8dd137447821e50846c3b488c532efb84be95d106ae9487d7d6950974cc60c22\n\
verrouillee	6f3681147590bc4913ca3bf1bc79589ca83c142b2a6568791579ebd9c4fb6988\n\
glace	4a0e9fe6171aacec04e8952c4d0257b142ab7dfd1c8462428c7902d8e340219f\n\
rocheux	3fa222aa367aef9e3d5945dd8ea06a2441fc3184fa931f200689a949db82a84f\n\
lave	0f2f97f1cea77d45bb54f5bf9020e7b492f91b64c54732bac97ac5e29164dd95\n\
gazeuse	a05a01437f7082f1191fe83cba52363be93d5458df1d043d7279a9febca06d57\n\
comete	7c137df259affcbd6fdc91ece06d24b0af29fcd14a28a28dba43a9f70da600f6\n\
nebuleuse	79baa282a1eac233b16e4cf8d899f736f4086eafe8a0c50860347f6ebaa825f7\n\
ceinture	089144d87aa16acff523ac14fa3168630e1061a1dcafd1ca196fcec788a8d2ab\n\
asteroides	571b212b53246cd4665dc2431a19cae802c1be67c339157586ad5fb041d9032e\n\
anomalie	ec89751a6429e8280bda4fa25cb55da89fa98ede3a35ee654b04101d87f67cb9\n\
tellurique nuages 1 halo 1 calottes	140bae8a3637097a5e23b2375fe43d7fb2faeccb63bb6a0ed9cfad2fa3b22d10\n\
tellurique mer 0.8 bord 1	e4e174871b93763fb0e9ba789217203d3bfb104dd55c4c489dda80ea1709d01e\n\
verrouillee nuages 0.5 halo 0.6	abd8952cd0579e225ae7481b78fcc3fc6efcdc38dbef76efcd58181213664f99\n\
glace halo 0.5	31f71ddb9bffa70e407defabc44c6bdfea3adf800186b267689a53ec36d45c07\n\
gazeuse tempete tache anneau	a4be04de8c5dfffbcb126ef9149ed139d3d85e5c32ab5115ff945d09e04a84cb\n\
gazeuse bandes_couleurs	c6d64c8be3d0cd3714ed3cd89b401a40385c1c6af271f9e94aacbe43c131b28a";

#[test]
fn les_empreintes_du_dessin_ne_bougent_pas() {
    let sortie: Vec<String> = corps()
        .iter()
        .map(|(n, a)| format!("{n}\t{}", sha256(&dessiner(a, 64, VERSION_RENDU).unwrap())))
        .collect();
    assert_eq!(sortie.join("\n"), EMPREINTES);
}
