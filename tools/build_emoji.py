"""Tạo data/emoji.json: bản đồ từ Phần Lan -> emoji để hiện hình minh họa. Chạy: python3 tools/build_emoji.py
Chỉ giữ các từ đang có trong bộ từ vựng; in ra số từ khớp. Thêm cặp mới vào PAIRS rồi chạy lại (không ảnh hưởng ID/tiến độ)."""
import glob, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAIRS = """kissa 🐈|koira 🐕|hevonen 🐎|lehmä 🐄|sika 🐖|lammas 🐑|vuohi 🐐|kana 🐔|ankka 🦆|kala 🐟|lintu 🐦|hiiri 🐁|rotta 🐀|jänis 🐇|kettu 🦊|susi 🐺|karhu 🐻|hirvi 🫎|poro 🦌|orava 🐿️|siili 🦔|sammakko 🐸|käärme 🐍|perhonen 🦋|mehiläinen 🐝|muurahainen 🐜|hämähäkki 🕷️|hyttynen 🦟|lepakko 🦇|joutsen 🦢|pöllö 🦉|kotka 🦅|norsu 🐘|leijona 🦁|tiikeri 🐅|apina 🐒|kilpikonna 🐢|hai 🦈|valas 🐋|delfiini 🐬|rapu 🦀|simpukka 🐚
omena 🍎|päärynä 🍐|banaani 🍌|appelsiini 🍊|sitruuna 🍋|viinirypäle 🍇|mansikka 🍓|mustikka 🫐|kirsikka 🍒|persikka 🍑|ananas 🍍|vesimeloni 🍉|tomaatti 🍅|peruna 🥔|porkkana 🥕|kurkku 🥒|sipuli 🧅|valkosipuli 🧄|maissi 🌽|sieni 🍄|paprika 🫑|salaatti 🥬|leipä 🍞|juusto 🧀|muna 🥚|maito 🥛|voi 🧈|liha 🍖|makkara 🌭|kinkku 🍖|riisi 🍚|pasta 🍝|pizza 🍕|hampurilainen 🍔|keitto 🍲|kakku 🎂|keksi 🍪|suklaa 🍫|jäätelö 🍦|karkki 🍬|hunaja 🍯|kahvi ☕|tee 🍵|vesi 💧|olut 🍺|viini 🍷|mehu 🧃|suola 🧂|sokeri 🍬|pulla 🥐|vohveli 🧇|kala 🐟
aurinko ☀️|kuu 🌙|tähti ⭐|pilvi ☁️|sade 🌧️|lumi ❄️|tuuli 💨|ukkonen ⛈️|sateenkaari 🌈|tuli 🔥|jää 🧊|meri 🌊|järvi 🏞️|joki 🏞️|vuori ⛰️|metsä 🌲|puu 🌳|kukka 🌸|ruusu 🌹|ruoho 🌱|lehti 🍃|kivi 🪨|hiekka 🏖️|ranta 🏖️|saari 🏝️|tulivuori 🌋
talo 🏠|koti 🏡|koulu 🏫|sairaala 🏥|kirkko ⛪|linna 🏰|kauppa 🏪|pankki 🏦|hotelli 🏨|ravintola 🍽️|kirjasto 📚|museo 🏛️|asema 🚉|lentokenttä ✈️|silta 🌉|katu 🛣️|tie 🛣️|toimisto 🏢|tehdas 🏭|sauna 🧖|puisto 🌳|ovi 🚪|ikkuna 🪟|katto 🏠|kellari 🏚️|parveke 🏙️
auto 🚗|bussi 🚌|juna 🚆|raitiovaunu 🚋|metro 🚇|lentokone ✈️|laiva 🚢|vene ⛵|polkupyörä 🚲|moottoripyörä 🏍️|taksi 🚕|pyörä 🛞|helikopteri 🚁|kuorma-auto 🚚|ambulanssi 🚑|liikennevalot 🚦|lippu 🎫|matkalaukku 🧳|kartta 🗺️|ajokortti 🪪
pöytä 🪑|tuoli 🪑|sänky 🛏️|sohva 🛋️|lamppu 💡|kello 🕒|peili 🪞|avain 🔑|lukko 🔒|ovikello 🔔|jääkaappi 🧊|uuni 🔥|lautanen 🍽️|kuppi ☕|lasi 🥛|veitsi 🔪|haarukka 🍴|lusikka 🥄|pullo 🍾|pata 🍲|kattila 🍲|saippua 🧼|pyyhe 🧺|hammasharja 🪥|kampa 💇|vuode 🛏️|suihku 🚿|wc 🚽|pesukone 🧺|pyykinpesukone 🧺|tiskikone 🍽️|imuri 🧹|luuta 🧹|kirja 📖|lehti 📰|sanomalehti 📰|kynä 🖊️|paperi 📄|kirje 💌|sähköposti 📧|puhelin 📱|matkapuhelin 📱|tietokone 💻|televisio 📺|radio 📻|kamera 📷|valokuva 📷|kuva 🖼️|musiikki 🎵|laulu 🎤|kitara 🎸|piano 🎹|rumpu 🥁|elokuva 🎬|teatteri 🎭|peli ⚽|lahja 🎁|raha 💶|kolikko 🪙|lompakko 👛|laukku 👜|reppu 🎒|sateenvarjo ☂️
paita 👕|housut 👖|mekko 👗|takki 🧥|hame 👗|sukka 🧦|kenkä 👟|saapas 🥾|lakki 🧢|hattu 👒|huivi 🧣|käsine 🧤|lapaset 🧤|silmälasit 👓|kello ⌚|sormus 💍|puku 🤵
pää 🗣️|silmä 👁️|korva 👂|nenä 👃|suu 👄|hammas 🦷|kieli 👅|käsi ✋|sormi 👆|jalka 🦵|jalkaterä 🦶|sydän ❤️|aivot 🧠|luu 🦴|vatsa 🫃|lääke 💊|rokote 💉|kuume 🌡️|sairaala 🏥|lääkäri 🧑‍⚕️|hammaslääkäri 🦷|apteekki 💊|ensiapu 🚑|side 🩹
äiti 👩|isä 👨|lapsi 🧒|vauva 👶|poika 👦|tyttö 👧|mies 👨|nainen 👩|isoäiti 👵|isoisä 👴|perhe 👪|ystävä 🤝|opettaja 🧑‍🏫|kokki 🧑‍🍳|poliisi 👮|palomies 🧑‍🚒|sairaanhoitaja 👩‍⚕️|kuljettaja 🧑‍✈️|lentäjä 🧑‍✈️|taiteilija 🧑‍🎨|muusikko 🧑‍🎤|maanviljelijä 🧑‍🌾|insinööri 🧑‍🔧|mekaanikko 🧑‍🔧|tutkija 🧑‍🔬|kuningas 🤴|kuningatar 👸
jalkapallo ⚽|jääkiekko 🏒|koripallo 🏀|uinti 🏊|juoksu 🏃|hiihto ⛷️|luistelu ⛸️|pyöräily 🚴|tennis 🎾|golf ⛳|jooga 🧘|kuntosali 🏋️|shakki ♟️|kortti 🃏|nyrkkeily 🥊|lumilauta 🏂
punainen 🔴|sininen 🔵|vihreä 🟢|keltainen 🟡|oranssi 🟠|violetti 🟣|ruskea 🟤|musta ⚫|valkoinen ⚪
yksi 1️⃣|kaksi 2️⃣|kolme 3️⃣|neljä 4️⃣|viisi 5️⃣|kuusi 6️⃣|seitsemän 7️⃣|kahdeksan 8️⃣|yhdeksän 9️⃣|kymmenen 🔟
joulu 🎄|joulupukki 🎅|pääsiäinen 🐣|syntymäpäivä 🎂|häät 💒|juhannus 🔥|kesä ☀️|talvi ❄️|syksy 🍂|kevät 🌷
suomi 🇫🇮|Suomi 🇫🇮|Helsinki 🌆|lippu 🏳️|sauna 🧖|revontulet 🌌|kaamos 🌑|mökki 🛖|pesäpallo ⚾|hiihtäjä ⛷️
työ 💼|rahat 💰|raha 💶|pankkitili 🏦|vakuutus 🛡️|vaalit 🗳️|oikeus ⚖️|laki 📜|poliisi 👮|kokous 👥|sähkö ⚡|akku 🔋|robotti 🤖|tekoäly 🤖|internet 🌐|salasana 🔐|postilaatikko 📬|paketti 📦|posti 📮|kirjekuori ✉️
nauraa 😄|itkeä 😢|nukkua 😴|syödä 🍽️|juoda 🥤|lukea 📖|kirjoittaa ✍️|laulaa 🎤|tanssia 💃|uida 🏊|juosta 🏃|kävellä 🚶|ajaa 🚗|lentää ✈️|soittaa 📞|ostaa 🛒|maksaa 💳|keittää 🍳|siivota 🧹|pestä 🧼|piirtää ✏️|maalata 🎨|ajatella 💭|rakastaa ❤️|tervehtiä 👋|hymyillä 😊
iloinen 😊|surullinen 😢|vihainen 😠|väsynyt 😴|nälkäinen 🤤|sairas 🤒|kuuma 🥵|kylmä 🥶|pelästynyt 😨|yllättynyt 😮|rakastunut 😍""".replace("\n", "|").split("|")
words = set()
for p in glob.glob(os.path.join(ROOT, "data/packs/*.json")):
    for w in json.load(open(p, encoding="utf-8"))["words"]: words.add(w["fi"].lower())
# Từ nhiều nghĩa: bỏ qua để hình không gây hiểu nhầm (vd kuusi = số 6 hoặc cây vân sam, kuu = mặt trăng hoặc tháng)
BLOCK = {"kuusi", "kieli", "lehti", "kuu", "jää", "voi", "side", "asema", "pää", "kello", "lippu", "tuli", "kynä"}
out, miss = {}, []
for pair in PAIRS:
    pair = pair.strip()
    if not pair: continue
    fi, emoji = pair.split(" ", 1)
    if fi.lower() in BLOCK: continue
    if fi.lower() in words: out.setdefault(fi.lower(), emoji.strip())
    else: miss.append(fi)
json.dump(out, open(os.path.join(ROOT, "data/emoji.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)
print(f"{len(out)} từ có hình (bỏ {len(miss)} từ không có trong bộ từ vựng)")
