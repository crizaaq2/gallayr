# Hagga Taabuur (Soomaali)

Hagga isticmaalaha ee nidaamka tartanka **Taabuur** — fasallada 4aad, 5aad, 6aad iyo 7aad.
Nidaamku wuxuu ku shaqaynayaa boggan internet-ka (localStorage) — xogtu way sii jirtaa
marka aad soo dejiso ama furto bog cusub.

## 1. Guud ahaan

- **Mawsimka (Season)** — tartan; Admin ayaa sameeya, waxayna leedahay Round-yo (6 caadi ahaan).
- **Round** — hal tartan oo fasal kasta la qiimeeyo. Xaaladdiisa:
  `Draft → Open → In Progress → Ready for Finalization → Published`.
- **Dhibcood fasal kasta (ugu badnaan 30):** 25 system + 5 Judge Mark.
  - **System = 25 − jarista shuruudaha − jarista waqtiga.**
  - Shuruudaha: 3–4 shuruudood, mid kasta 7 dhibcood (21) + time cap 4 = 25 (waa in lagu
    furo Open kaddib).
  - Waqtiga: bartilmaameed 15 daqiiqo; ka badan → `over_rate` daqiiqad kasta, ka yaraan →
    `under_rate`; ugu badnaan `time_cap`.
- **Xiriiriye (Xiriiriye)** — hal arday fasal kasta oo fasal lagu magacaabo Round kasta;
  waa inuu ka qaybgalay ama si cad loogu sheegaa inuusan ka qaybgalin.
- **Final Submit = Publish** — ma jiro approval dheeraad ah; hal riix ayuu xaqiijiyaa,
  dib ayuu u xisaabiyaa, wuxuu bixiyaa billadaha, wuxuu xiraa oo daabacaa.

## 2. Admin

Fur **Admin → Taabuur**.

### Overview
- Xaaladda mawsimka, tirada Round-yada la daabacay, fasallada, digniinaha.
- Badhamada: **Seasons & summary**, **History CSV** (taariikhda ardayda & Xiriiriyeyaasha),
  **Audit CSV** (diwaanka falalka).

### Seasons (Mawsimad & Round-yo)
- **New Season** — magac + tirada Round-yo (default 6) + dejimaha dhibcoodka (round total,
  judge max, target, rates, time cap).
- **Round card** → **Round Setup**: taariikh, 3–4 shuruudood (wadartoodu waa inay tahay
  `21 + 4 = 25`), **Open Round** (xakamaynta seasons/round-yada waxay leeyihiin
  **Access Season**).
- Ka hor Open waa laga beddeli karaa dejinta; Open kaddib waa la xiraa (Admin sabab iyo
  audit leh ayuu beddeli karaa).
- **CSV** — xogta mawsimka soo dejiso.

### Permissions (Ogolaansho)
Mid kasta macallin:
- **View** — aragta natiijooyinka la daabacay oo kaliya.
- **Add** — gelinta Student Marks & Class Marks fasallada/round-yada loo xilsaaray.
- **Edit** — (wuxuu u baahan yahay Add) saxidda ka dib Submit ka hor Publish; **sabab
  waa lagama maarmaan** ah, waxaana lagu qoraa Audit Log.
- **Final Submit** — doorashada guuleystayaasha (Best Student / Xiriiriye) iyo Final
  Submit waxay u furan yihiin macallin leh **Add + Edit** (ama Admin) — `finalize`
  ogolaanshii waa la qaaday.
- **Access Season** — maamulka lifecycle-ka: sameynta/saxidda Season, Round-yada,
  shuurudaha (criteria), Open/Close Round, Archive — wuxuu bixiyaa Admin-ka.
- **Xallinta Tie-ka** — macallin leh **Edit** (ama Admin) ayaa sarreysa fasallada
  isku dhibco (sabab waa lagama maarmaan).
- **Classes / Rounds** — xaddida fasallada iyo Round-yada; **ownClass** = fasalkeeda
  kaliya (haddii laga reebo, xitaa haddii liiska lagu daray wuu reebayaa).

### Monitor & Finalization
- **Monitor** — xaaladda afarta fasal, qofka gelinaya, ka-qaybgalka.
- **Tie (bar bar dhac)** — haddii ay dhacdo, **Admin** keliya wuxuu siinayaa kala-horreynta
  (4 fasal + sabab); Final Submit waa la diidayaa ilaa la xalliyo.
- **Final Submit** — xaqiijin, dib-u-xisaabid, billado 🥇🥈🥉, xiritaan iyo daabacaad.
- **Reopen** — dib u fur; natiijadii hore waxay ku jirtaa `history`.

### Audit Log
Falalka muhiimka ah oo dhan: beddelka dejimaha, ogolaanshaha, saxidda, manual time,
Final Submit, Reopen, export-ka.

## 3. Macallin

Fur **Teacher → Taabuur** (aragga) iyo **Enter Marks** (gelinta).

### Taabuur (guriga)
- Ogolaanshahaaga, liiska Round-yada aad fasax u leedahay, iyo natiijada la daabacay
  (riix Round-ka daabacan).

### Enter Marks
1. **Dooro Round iyo fasal** (fasallada aad fasax u leedahay oo keliya).
2. **Student Marks**
   - Raadi arday **magac ama Student ID** gudaha fasalkaaga — **arday cusub ma abuurto**
     (haddii aan la helin, wargeli Admin).
   - **Add** — ku dar qayb-galka; qiimayn: **Liita 1 / Dhexe 2 / Fiican 3**.
   - **Make Xiriiriye** — hal qof; kadib xaqiiji **ka-qaybgalka** (Yes / No).
   - **Submit Student Marks** — waa inuu leeyahay ugu yaraan hal qof, dhammaan
     qiimayaasha, iyo Xiriiriye la magacaabay + ka-qaybgal cad.
3. **Class Marks**
   - **Start / End** (badhan; haddii aad gacanta ku qorto waqtiga → **sabab** waa lagama
     maarmaan ah, waxaana lagu qoraa Audit).
   - Shuruudaha: **Pending / ✔ Fulfilled / ✖ Not fulfilled** — dhammaan waa in la
     jawaabaa (Sugaya laguma submit-gareyn karo).
   - **Judge Mark 1–5**, eeg **preview**-ga nool.
   - **Save draft** ka dib **Submit Class Marks** (waa inuu Student Marks horay u submit
     noqday).
4. **Rounds** — xaaladda fasalkaaga iyo tan Round-ka.
5. **Finalization** (macallin leh **Add + Edit**, ama Admin)
   - Liiska **musharraxiinta** (ardayda Fiican = 3) iyo **Xiriiriyeyaasha** ka qaybgalay.
   - **No award** haddii aan qof la dooran — **sabab** waa lagama maarmaan.
   - **Final Submit (publish)** — marka dhammaan shuruudaha la buuxiyay.

### Saxid (Edit)
Ka dib Submit, ka hor Publish: waa inaad haysataa **Edit**, **sabab**na bixisaa —
fasalka wuu noqonayaa *Reopened* oo waa in dib loo submit-gareeyaa.

## 4. Natiijada guud (cid kasta)

Fur **`/results/`** — hoosta **Taabuur Competition Results** waxaad ka aragtaa Round-yada
la daacay: kala-horreynta, billadaha, dhibcoodka, Best Student iyo Best Xiriiriye —
aan login lahayn.

## 5. Wixii aan shaqayn

- Round weli **Draft** ah → kaliya Admin ayaa furaya.
- **View** keliya → "You have View permission only".
- Fasal kale / Round aan loo xilsaaray → "not assigned to you".
- Dhibcoodka shuruudaha + time cap aan 25 ahayn → Open waa la diidayaa.
- Xiriiriye aan la magacaabin ama ka-qaybgeedu adag yahay → Submit/ Final waa la diidayaa.
- Kala-horreynta bar bar dhac aan la xallin → Final Submit waa la diidayaa.
