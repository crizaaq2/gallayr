# TAABUUR SYSTEM — QORSHAHA SHAQADA IYO XEERARKA NIDAAMKA

**Nooca:** 1.0  
**Ujeeddo:** Dukumenti shuruudo iyo hab-shaqo ah oo agent-ka dhisaya system-ka Taabuurka uu raacayo.  
**Muhiim:** Dukumentigan wuxuu sharxayaa shaqada, xogta, xeerarka, xisaabta, ogolaanshaha iyo habka socodka. Ma bixinayo tilmaamo gaar ah oo ku saabsan muuqaalka ama design-ka.

---

## 1. Ujeeddada guud

Dhis system lagu maamulo qiimaynta Taabuurka ee iskuulka. System-ku waa inuu fududeeyaa shaqada qiimeeyaha iyo macallimiinta, kaydiyaa xogta saxda ah, xisaabiyaa dhibcaha, kala saaraa afarta fasal, diiwaangeliyaa ardayda dhab ahaan wax soo bandhigtay, isla markaana soo saaraa natiijada wareeg kasta iyo guud ahaan mawsimka.

System-ku ma aha meel xog keliya lagu qoro. Waa inuu noqdaa nidaam shaqaynaya oo isku xiran, leh xeerar la hubiyo, xisaab server-ka ka dhacda, taariikh xogeed la ilaalinayo, iyo awoodaha isticmaale kasta oo si sax ah loo xaddiday.

### 1.1 Afarta fasal

Tartanka waxaa ka qaybgalaya afartan fasal oo joogto ah:

1. Fasalka 4aad
2. Fasalka 5aad
3. Fasalka 6aad
4. Fasalka 7aad

Afartaas fasal waa inay ka muuqdaan wareeg kasta. Haddii fasal aanu maalintaas soo bandhigin, Admin-ku waa inuu si cad ugu calaamadeeyaa **Absent**; fasal maqane ah looma qaadan karo in xogtiisu si kama' ah u luntay.

### 1.2 Mawsim iyo Round

- **Mawsim (Season):** Ururinta wareegyada tartanka. Tirada caadiga ah waa 6 Round, laakiin Admin-ku wuu beddeli karaa.
- **Round:** Wareeg kasta oo afarta fasal lagu qiimeeyo.
- Round kasta wuxuu leeyahay shuruudo, waqti, qiimayn, arday ka qaybgalay, afar Xiriiriye (hal fasal kasta) iyo natiijo u gaar ah.
- Mawsim cusub waa inuu ka bilaabmaa xog cusub oo tartan ah, laakiin xogta mawsimyadii hore waa inay sii jirtaa oo la baari karo.

---

## 2. Doorarka iyo ogolaanshaha

Waxaa jira laba nooc oo isticmaale oo waaweyn: **Admin** iyo **Macallin (Teacher)**. Ardaydu system-ka login kuma laha.

### 2.1 Admin

Admin-ku waa maamulaha guud, wuxuuna leeyahay awood buuxda oo aan ku xirnayn ogolaanshaha macallimiinta. Wuxuu awood u leeyahay:

- Abuurista, wax-ka-beddelka, furitaanka, xiritaanka, dib-u-furista iyo kaydinta Mawsimyada iyo Round-yada.
- Dejinta shuruudaha Round kasta, dhibcaha shuruudaha, waqtiga la rabo iyo qiimaha jarista.
- Diiwaangelinta fasallada iyo ardayda; saxidda xogta ardayda; wareejinta fasal; joojinta/soo celinta diiwaanka.
- Abuurista macallimiinta, dejinta password-kooda, joojinta/soo celinta akoonnada iyo dejinta fasallada/Round-yada ay geli karaan.
- Dejinta ogolaanshaha View, Add iyo Edit.
- Gelinta ama saxidda dhammaan natiijooyinka, oo ay ku jiraan 1–5 dhibcood.
- Doorashada Best Student iyo Best Xiriiriye, Final Submit iyo Publish.
- Dib-u-furista Round ama xog la xiray, iyadoo sabab iyo Audit Log la diiwaangelinayo.
- Aragidda dhammaan xogta, warbixinnada, taariikhda wax-ka-beddelka iyo Export-ka.

### 2.2 Macallin (Teacher)

Macallinku wuxuu arki karaa ama qaban karaa oo keliya hawlaha uu Admin-ku u oggolaaday. Ogolaanshuhu waa inuu ka shaqeeyaa frontend-ka iyo backend-ka labadaba.

#### View

- Wuxuu arki karaa oo keliya natiijooyinka la Final Submit/Publish gareeyay ee loo oggolaaday inuu arko.
- Ma geli karo xog cusub, ma beddeli karo xog, mana arki karo xogta gudaha ee Round aan weli la daabicin.
- View macnaheedu ma aha inuu arki karo dhammaan xogta ardayda iyo qiimaynta gaarka ah. Xogtaas waxaa heli kara oo keliya dadka loo oggolaaday.

#### Add

- Wuxuu geli karaa qaybta **Enter Marks** ee Round-yada iyo fasallada loo oggolaaday.
- Wuxuu geli karaa Class Marks, Student Marks, qiimaynta 1–5 iyo xogta ka-qaybgalka ardayda.
- Wuxuu dooran karaa arday hore Admin u diiwaangeliyay; ma abuuri karo Student Account cusub.
- Wuxuu gudbin karaa xogta (Submit) ee loo fasaxay.
- Kahor Submit, wuxuu sixi karaa draft-kiisa.
- Add keligiis ma siinayo awood uu ku abuuro Round, beddelo shuruudaha, beddelo dejinta waqtiga, maamulo users ama tirtiro diiwaanno.

#### Edit

- **Edit waxaa la siin karaa oo keliya macallin haysta Add.** Haddii Add laga qaado, Edit si toos ah waa inuu u istaagaa.
- Edit wuxuu macallinka siin karaa awood uu ku saxo xog uu xaq u leeyahay inuu wax ka beddelo ka dib Submit, laakiin ka hor Final Submit/Publish ee Round-ka.
- Wax-ka-beddel kasta oo Edit ah waa inuu yeeshaa sabab iyo Audit Log.
- Ka dib Final Submit/Publish, macallin ma beddeli karo xogta. Admin keliya ayaa dib u furi kara Round-ka isagoo qoraya sabab.

#### Awoodda Finalization-ka

Si aanay macallimiin kala duwan u samayn doorashooyin is khilaafsan:

- Admin-ku mar walba wuu dooran karaa Best Student iyo Best Xiriiriye, wuxuuna samayn karaa Final Submit.
- Admin-ku wuxuu Round kasta u magacaabi karaa **hal macallin oo Finalizer ah**. Macallinkaas waa inuu leeyahay Add iyo ogolaanshaha Finalize ee Round-kaas.
- Macallin Add haysta oo aan Finalizer loo magacaabin wuxuu geli karaa/gudbin karaa xogta fasalka loo oggolaaday, laakiin ma samayn karo Final Submit-ka Round-ka oo dhan.
- Haddii Finalizer aan la magacaabin, Admin keliya ayaa Final Submit samayn kara.
- Ogolaanshaha Finalize waa mid si cad loo kaydiyo, laguna xaddido Round-ka ama Mawsimka; looma qaadan karo inuu si toos ah uga yimaado Add.

### 2.3 Xaddidaadaha macallinka

- Macallin waxaa loo xaddidi karaa fasallo iyo Round-yo gaar ah.
- Macallin ma geli karo fasal/Round aanu fasax u haysan, xitaa haddii uu URL ama API request si toos ah u isticmaalo.
- Admin-ku wuxuu dejin karaa in macallin aanu qiimayn karin fasalka uu isagu masuulka ka yahay. Dejintan waa ikhtiyaar Admin-ku maamulo; haddii la hawlgeliyo, backend-ku waa inuu xannibaa.
- Macallin ma tirtiri karo arday, fasal, Round ama natiijo rasmi ah.

---

## 3. Xogta aasaasiga ah ee la diiwaangelinayo

### 3.1 Fasallada

System-ka waxaa ku jira afarta fasal ee kor ku xusan. Fasalka kasta wuxuu yeelanayaa:

- `class_id` gaar ah
- `class_name` iyo `grade_number`
- Xaalad active/inactive
- Liiska ardayda fasalkaas
- Liiska macallimiinta fasalkaas loo oggolaaday

Fasalladu ma aha in Round kasta dib loo abuuro. Round-yadu waxay tixraacayaan isla afarta fasal.

### 3.2 Ardayda

Arday kasta hal mar ayaa laga diiwaangelinayaa qaybta Admin-ka. Xogta ugu yar:

- Student ID gaar ah oo aan laba arday wadaagin
- Magaca oo saddexan (Full Name)
- Fasalka uu ka tirsan yahay
- Xaalad active/inactive
- Taariikhda la diiwaangeliyay iyo qofkii diiwaangeliyay

Student ID-ga waxaa habboon in si otomaatig ah oo isku xigta loo abuuro (tusaale 001, 002, 003...), iyadoo database-ku dammaanad qaadayo inuusan laba jeer soo bixin. ID hore looma beddelo ama dib looma isticmaalo sababta oo ah arday waa la archive-gareeyay ama Recycle Bin la geeyay.

Macallinku ma abuuri karo arday cusub isagoo adeegsanaya Enter Marks. Haddii arday aan la helin, system-ku wuxuu muujinayaa **Student not found** ama **La xiriir Admin si ardayga loo diiwaangeliyo**. Macallinku wuxuu raadin karaa ardayda fasalka/ fasallada loo fasaxay oo keliya.

### 3.3 Raadinta iyo doorashada ardayga Round-ka

Marka ardaygu dhab ahaan istaago oo uu wax soo bandhigayo:

1. Macallinku wuxuu doortaa Round-ka iyo fasalka.
2. Wuxuu raadiyaa arday horay loo diiwaangeliyay, isagoo adeegsan kara magac ama Student ID.
3. Natiijada raadintu waxay ku koobnaanaysaa fasalka la doortay iyo fasallada uu macallinku fasax u haysto.
4. Wuxuu doortaa ardayga jira.
5. Wuxuu siinayaa qiimaynta Liita, Dhexe ama Fiican.
6. System-ku wuxuu kaydiyaa hal participation record oo ardaygaas u gaar ah Round-kaas.

Arday la doortay laba jeer isla Round-ka ma abuuri karo laba ka-qaybgal. Haddii rating-giisa la saxo, record-kii hore ayaa la cusboonaysiinayaa, waxaana isbeddelka lagu qorayaa Audit Log.

### 3.4 Ka-qaybgalka ardayda

Ka-qaybgalka waa in lagu xisaabiyaa **arday + Round**, ee aan lagu xisaabin inta jeer ee magaciisa la raadiyay ama badhanka la taabtay.

Tusaale:

- Axmed wuxuu ka qaybgalay Round 1 iyo Round 2: tiradiisu waa 2.
- Haddii mar labaad Round 2 lagu doorto, tiradiisu weli waa 2.
- Haddii Round 3 lagu daro, tiradiisu waxay noqotaa 3.

Admin-ku wuxuu arki karaa arday kasta:

- Tirada Round-yada uu ka qaybgalay
- Round-yada uu ka qaybgalay
- Fasalka uu markaas ka tirsanaa
- Qiimaynta uu Round kasta helay
- Haddii uu ahaa Xiriiriye iyo in kale

Taariikhda ka-qaybgalka waa in la ilaaliyo xitaa haddii ardayga la archive-gareeyo ama fasal kale loo wareejiyo.

---

## 4. Xiriiriyaha fasalka

### 4.1 Xeerka Xiriiriyaha

- Round kasta, fasal kasta wuxuu leeyahay ugu badnaan hal Xiriiriye oo firfircoon.
- Haddii afarta fasal ay dhammaantood tartamayaan, waxaa jiri kara afar Xiriiriye: hal fasal kasta.
- Xiriiriyuhu waa inuu arday ka yahay isla fasalka loo magacaabay.
- Xiriiriyaha waxaa lagu doortaa arday hore loo diiwaangeliyay; macallin ma abuuri karo qof cusub.
- Xiriiriyaha waa in si gaar ah loogu calaamadiyaa xogta Round-ka, lana kaydiyaa cidda dooratay iyo goorta la doortay.
- Xiriiriye hore oo Round kale ahaa waa inuu taariikh ahaan sii muuqdaa. Doorashada cusub ma tirtirayso taariikhda hore.

### 4.2 Ka-qaybgalka Xiriiriyaha

Doorashada Xiriiriye iyo xaqiijinta inuu ka qaybgalay waa laba xogood oo kala duwan:

- `designated`: ardayga loo magacaabay Xiriiriye.
- `participated`: in Xiriiriyahaasi dhab ahaan ka soo qaybgalay Round-ka.

Finalization-ka waxaa lagu soo bandhigayaa tirada Xiriiriyeyaasha dhab ahaan ka qaybgalay, tusaale `4/4`, `3/4` ama `2/4`.

Xiriiriyaha sidoo kale wuxuu heli karaa qiimaynta Liita/Dhexe/Fiican, haddii qiimayn loo sameeyo. Qiimayntiisa waa xog gaar ah oo uu system-ku kaydiyo.

### 4.3 Best Xiriiriye

Marka xogta afarta fasal la dhammeeyo:

- System-ku wuxuu soo bandhigayaa Xiriiriyeyaasha dhab ahaan ka qaybgalay Round-ka.
- Wuxuu muujinayaa magaca, fasalka iyo qiimayntiisa (haddii rating la geliyay).
- Macallinka Finalizer-ka ah ama Admin-ka ayaa hal qof ka dooranaya.
- Qof aan Xiriiriye loo magacaabin ama aan ka qaybgalin Round-ka kama mid noqon karo liiska musharraxiinta Best Xiriiriye.
- Haddii afarta Xiriiriye ay ka qaybgalaan, liiska musharraxiintu waa afar qof.

---

## 5. Qiimaynta ardayda soo bandhigta

Arday kasta oo dhab ahaan soo bandhiga waxaa la siinayaa mid ka mid ah saddex qiimayn:

| Qiimayn | Qiime gudaha ah | Macnaha |
|---|---:|---|
| Liita (Low) | 1 | Bandhiggu wuu liitay |
| Dhexe (Medium) | 2 | Bandhiggu waa dhexdhexaad |
| Fiican (Good) | 3 | Bandhiggu waa fiican yahay |

Shuruudahan:

- Qiimayntani **kuma darsamayso 30-ka dhibcood ee fasalka**.
- Waxay ku saabsan tahay ardayga shakhsiga ah, mana beddelayso dhibcaha Class Marks.
- Arday kasta oo soo bandhiga waa in rating la siiyaa ka hor inta aan xogta Student Marks la Submit-gareyn.
- Xiriiriyaha waxaa sidoo kale loo qiimayn karaa isla saddexdan heer.
- Rating-ka waa in lagu kaydiyaa Round-kaas; Round kale wuxuu yeelan karaa rating kale.

### 5.1 Best Student

Marka afarta fasal ay dhammaantood xogtooda gudbiyaan ama maqnaanshahooda si rasmi ah loo calaamadiyo:

1. System-ku wuxuu soo ururinayaa dhammaan ardayda Round-kaas lagu qiimeeyay **Fiican (3)**.
2. Liiska waxaa lagu muujinayaa magaca ardayga, fasalkiisa iyo xogta ku saabsan bandhiggiisa.
3. Macallinka Finalizer-ka ah ama Admin-ka ayaa ka dhex dooranaya **hal Best Student**.
4. System-ku iskama doorto qofka guulaysta; wuxuu diyaariyaa musharraxiinta oo keliya.
5. Arday aan rating-giisu ahayn Fiican kama soo muuqanayo liiska Best Student.
6. Ardayga la doortay waa inuu ka mid yahay ardaydii dhab ahaan soo bandhigtay Round-kaas.

Haddii aan Round-kaas jirin arday Fiican helay, system-ku waa inuusan si been ah qof u dooran. Wuxuu muujinayaa in musharrax Best Student aanu jirin. Admin-ku wuxuu dib u eegi karaa xogta ama si cad ayuu u diiwaangelin karaa in wareeggaas aanu lahayn Best Student. Go'aankaas iyo sababtiisa waa in la kaydiyaa.

---

## 6. Enter Marks — hawsha macallinka

Macallinka loo fasaxay wuxuu helayaa qaybta Enter Marks oo leh saddex shaqo oo kala duwan:

1. **Student Marks**
2. **Class Marks**
3. **Rounds**

Macallinku marka hore wuxuu doortaa Round iyo fasalka uu fasax u haysto. Nidaamku waa inuu xogta si sax ah ugu xiraa labadaba. Natiijo Round kale ama fasal kale kama muuqan karto meeshaas.

### 6.1 Student Marks

- Soo bandhig ardayda fasalka la doortay ama search laga sameeyo liiska ardayda fasalkaas.
- Raadinta ku samee magaca ama Student ID.
- Macallinku wuxuu dooran karaa oo keliya arday hore loo diiwaangeliyay.
- Arday kasta oo dhab ahaan soo bandhiga waxaa la siiyaa Liita, Dhexe ama Fiican.
- Waxaa jira meel lagu calaamadiyo Xiriiriyaha fasalkaas; hal Xiriiriye oo keliya ayaa Round + Class u jiri kara.
- Xiriiriyaha la doortay waa inuu ka tirsan yahay fasalkaas.
- System-ku wuxuu muujiyaa tirada ardayda soo bandhigtay, tusaale `7 arday ayaa soo bandhigay`.
- Waxaa la muujiyaa inta xog la kaydiyay iyo inta weli dhiman.
- Submit-ku wuu diidayaa rating maqan ama arday isku Round ku celcelis ah.

### 6.2 Class Marks

Fasalka kasta iyo Round kasta waxaa loo kaydiyaa hal Class Marks record.

Macallinku wuxuu gelinayaa:

- Waqtiga Start
- Waqtiga End
- Jawaabta shuruud kasta: ✔ Waa la fuliyay ama ✖ Lama fulin
- Judge Mark oo ah 1, 2, 3, 4 ama 5

Start/End waxaa habboon in lagu qabto badhamo `Start` iyo `End` ah oo waqtiga hadda jira kaydiya. Waxaa sidoo kale jiri kara gelin gacanta ah haddii qalabku cilad yeesho ama saacadda aan la qaban karin. Gelinta gacanta waa in la diiwaangeliyo, iyadoo sabab loo qorayo.

Macallinku waa inuu arki karaa preview xisaabeed, laakiin **server-ka** ayaa go'aaminaya dhibcaha ugu dambeeya. Client-ka ama browser-ka looma oggola inuu noqdo meesha keliya ee xisaabtu ku tiirsan tahay.

### 6.3 Rounds

Macallinku wuxuu arki karaa Round-yada uu fasax u haysto iyo xaaladdooda:

- Draft / diyaarinta
- Open / furan
- In Progress / xog la gelinayo
- Submitted / xogta fasalka waa la gudbiyay
- Finalized & Published / natiijada Round-ka waa la daabacay
- Reopened / Admin ayaa dib u furay
- Archived / waa la kaydiyay

Macallin View haysta wuxuu arki karaa oo keliya natiijooyinka la daabacay. Macallin Add haysta wuxuu arki karaa xogta hawshiisa iyo natiijooyinka la daabacay, laakiin ma arki karo xogta gaarka ah ee aanu fasax u haysan.

---

## 7. Xisaabta dhibcaha fasalka

### 7.1 Xeerka guud

Qiimaynta fasal kasta ee Round kasta waa ugu badnaan **30 dhibcood** (dejinta caadiga ah). Waxaa loo kala saarayaa:

- **25 dhibcood:** Qaybta system-ku xisaabiyo, oo ka kooban shuruudaha iyo waqtiga.
- **5 dhibcood:** Judge Mark uu geliyo macallinka loo fasaxay ama Admin.

Formula:

`round_total = system_score + judge_mark`

`system_score` ugu badnaan waa 25; `judge_mark` waa 1 ilaa 5; total-ka caadiga ah ugu badnaan waa 30.

Admin-ku wuu beddeli karaa `round_total` iyo `judge_max` ka hor inta Round-ka la furin. Dejinta Round-ka marka la furo waa in la snapshot-gareeyaa, si isbeddel dambe oo settings-ka guud ahi uusan u beddelin xisaab hore.

### 7.2 Shuruudaha Round-ka

- Round kasta Admin-ku wuxuu dejinayaa 3 ama 4 shuruudood (ama tiro kale oo Admin-ku si ula kac ah u oggolaado mustaqbalka).
- Shuruud kasta waxay leedahay magac/qoraal iyo dhibco laga jarayo haddii aan la fulin.
- Macallinku wuxuu dooranayaa ✔ ama ✖. Bilowga jawaabtu waa `Sugaya`; jawaab madhan lama oggola marka la Submit-gareynayo.
- ✔: dhibco lagama jaro.
- ✖: dhibcaha shuruudda ayaa laga jaraa.
- Shuruudaha Round-ka waa la xiraa marka Round-ka la furo. Isbeddel dambe Admin keliya ayuu samayn karaa, sabab iyo Audit Log-na waa waajib.

### 7.3 Hubinta 25-ka dhibcood

Ka hor Open, system-ku waa inuu xaqiijiyaa:

`sum(criteria_points) + time_cap = system_total`

Dejinta caadiga ah:

- `round_total = 30`
- `judge_max = 5`
- `system_total = 25`
- 3 shuruudood oo tusaale ahaan 7 + 7 + 7 = 21
- `time_cap = 4`
- 21 + 4 = 25

Haddii wadartu aysan sax ahayn, Round-ku ma furmayo. System-ku waa inuu muujiyo inta dhibcood ee ka dhiman ama ka badan.

### 7.4 Waqtiga

- Waqtiga bartilmaameedka caadiga ahi waa **15 daqiiqo** (`target_seconds = 900`).
- Start iyo End waa timestamps sax ah, laguna xisaabiyo muddada dhabta ah ee bandhigga.
- Admin-ku wuxuu dejin karaa bartilmaameed kale, haddii loo baahdo.
- Admin-ku wuxuu si gooni ah u dejin karaa qiimaha jarista waqtiga dheer (`over_rate`) iyo waqtiga gaaban (`under_rate`).
- Admin-ku wuxuu dejin karaa `grace_seconds` haddii uu rabo waqti dulqaad ah. Default-ku waa 0 ilbiriqsi ilaa Admin-ku beddelo; ha samayn dulqaad qarsoon oo aan la dejin.
- Admin-ku wuxuu dejin karaa `time_cap`, waana xadka ugu badan ee waqtiga laga jari karo.

Formula la adeegsado:

```text
elapsed_seconds = end_timestamp - start_timestamp
extra_minutes = max(0, elapsed_seconds - target_seconds - grace_seconds) / 60
short_minutes = max(0, target_seconds - elapsed_seconds - grace_seconds) / 60
raw_time_deduction = (extra_minutes * over_rate) + (short_minutes * under_rate)
time_deduction = min(time_cap, raw_time_deduction)
```

Jarista waxaa lagu xisaabin karaa qayb daqiiqadeed (proportional minutes), kadibna waxaa lagu wareejin karaa laba meelood oo jajab ah. Tusaalooyin:

- Target 15 daqiiqo, duration 15:00: jaris 0.
- Duration 17:00, `over_rate = 1`: jaris 2 dhibcood.
- Duration 12:00, `under_rate = 1`: jaris 3 dhibcood.
- Duration 12:00, `under_rate = 0.5`: jaris 1.5 dhibcood.
- Duration 25:00, `over_rate = 1`, `time_cap = 4`: jaris ugu badnaan 4 dhibcood.

Ha isticmaalin `ceil()` si ilbiriqsi keliya oo dhaafay loogu xisaabiyo daqiiqad buuxda, haddii aan Admin-ku si cad u dooran xeerkaas. Habka default-ka ah waa xisaab qayb-daqiiqadeed oo sax ah.

Start waa inuu ka horreeyaa End. Haddii End ka horreeyo Start, ama muddo aan macquul ahayn la geliyo, Submit waa in la diido ilaa Admin ama macallin leh awoodda saxidda uu sameeyo manual override oo sabab ku lifaaqo.

### 7.5 Formula-ga dhammaadka

```text
criteria_deduction = sum(points of criteria marked ✖)

system_score = max(
  0,
  system_total - criteria_deduction - time_deduction
)

class_total = system_score + judge_mark
```

- Dhibcaha ugu dambeeya waxaa lagu kaydin karaa laba meelood oo jajab ah.
- `system_score` kama hoos mari karo 0.
- Judge Mark waa inuu noqdaa integer 1–5 haddii fasalku soo bandhigay. Fasalka Absent ma laha Judge Mark.
- Xisaabta waxaa dib u sameynaya server-ka mar kasta oo xogta la Submit-gareeyo ama la Finalize-gareeyo.

---

## 8. Natiijada iyo kaalmaha afarta fasal

Marka dhammaan afarta fasal ay xogtooda gudbiyaan ama Admin-ku si rasmi ah u calaamadiyo fasal maqane, system-ku wuxuu kala saarayaa fasallada iyadoo la raacayo `class_total` oo ka sarreeya ilaa ka hooseeya.

### 8.1 Billadaha

- Kaalinta 1aad: 🥇
- Kaalinta 2aad: 🥈
- Kaalinta 3aad: 🥉
- Kaalinta 4aad: kaalinta waa la ogaanayaa gudaha system-ka, laakiin billad/abaalmarin kaalinta 4aad lama siinayo.

Nidaamku waa inuu kala saaraa afarta fasal, laakiin public result-ku wuxuu muujinayaa billadaha saddexda fasal ee ugu sarreeya iyo fasalka aan billad helin sida ku habboon.

### 8.2 Barbar-dhac (Tie)

Si aan billad isku mid ah laba fasal loogu qorin si kama' ah, tie-breaker-ka default-ka ah:

1. `class_total` ugu sarreeya.
2. Haddii total-ku siman yahay, Judge Mark (`judge_mark`) ugu sarreeya.
3. Haddii weli siman yahay, `time_deduction` ugu yar.
4. Haddii weli siman yahay, tirada shuruudaha ✖ ugu yar.
5. Haddii weli siman yahay, Finalizer/Admin ayaa si cad u doorta kala-horreynta.

Haddii go'aan Admin loo baahan yahay, Final Submit lama oggola ilaa go'aankaas la kaydiyo. Doorashada Admin-ka iyo sababta waa in Audit Log lagu qoraa.

### 8.3 Fasal maqane ah (Absent)

- Admin keliya ayaa fasal u calaamadin kara Absent.
- Absent wuxuu leeyahay total 0, Judge Mark ma laha, mana helayo billad.
- Absent waa in lagu muujiyaa natiijada gudaha si loo ogaado inuusan xog ka maqneyn qalad awgiis.
- Natiijada Mawsimka waa inay ilaalisaa xaaladda Absent ee Round kasta.

---

## 9. Finalization: Best Student, Best Xiriiriye iyo Final Submit

Tani waa tallaabada lagu soo gabagabeynayo Round-ka oo dhan.

### 9.1 Shuruudaha ka hor Finalization

Finalization-ka waxaa la furi karaa marka:

- Afarta fasal mid kasta uu yahay `Submitted` ama Admin si rasmi ah ugu calaamadiyay `Absent`.
- Fasalka Submitted uu leeyahay Start/End sax ah.
- Dhammaan shuruudaha fasalka laga jawaabay.
- Judge Mark 1–5 la geliyay fasal kasta oo aan Absent ahayn.
- Student Marks-ka fasal kasta la Submit-gareeyay, oo rating-ka arday kasta oo soo bandhigay la buuxiyay.
- Xiriiriyaha fasal kasta la magacaabay; ka-qaybgalka Xiriiriyaha waa la xaqiijiyay ama si cad ayaa loo calaamadiyay inuusan ka qaybgalin.
- Natiijooyinka fasallada iyo ranking-ku dib ayaa server-ka loogu xisaabiyay.
- Dhammaan tie-yada u baahan go'aan Admin la xalliyay.

### 9.2 Liiska Best Student

System-ku wuxuu soo saaraya dhammaan ardayda Round-kaas lagu qiimeeyay Fiican (rating 3), afarta fasal oo dhan. Liiska musharraxiintu wuxuu muujinayaa:

- Magaca ardayga
- Fasalka
- Student ID (kaliya dadka gudaha u oggol yahay)
- Qiimaynta
- Xogta ka-qaybgalka Round-ka

Finalizer/Admin ayaa hal qof dooranaya. System-ku ma dooranayo guulaystaha si otomaatig ah.

Haddii aan musharrax Fiican jirin, system-ku wuxuu muujinayaa in aan musharrax jirin. Admin-ku waa inuu go'aan ka gaaraa in Best Student aan la bixinayo wareeggaas, ama xog la saxayo kadib dib-u-eegis. Ma jiro qof system-ku si iska ah u magacaabi karo.

### 9.3 Liiska Best Xiriiriye

System-ku wuxuu soo saaraya Xiriiriyeyaasha fasallada ee dhab ahaan ka qaybgalay Round-ka. Wuxuu muujinayaa tirada, tusaale `4/4`, iyo faahfaahinta afarta qof haddii dhammaantood ka qayb galeen.

Finalizer/Admin wuxuu ka dooranayaa hal Best Xiriiriye. Qofku waa inuu noqdaa Xiriiriye loo magacaabay fasal ka mid ah, isla markaana ka qaybgalay Round-kaas.

### 9.4 Final Submit = Publish

Sida uu mulkiiluhu rabo, marka labada guuleyste (ama go'aan cad oo ah inaan la bixin) la dhammeeyo, qofka awoodda u leh wuxuu riixayaa **Final Submit**.

Final Submit-ku hal hawl ayuu qabanayaa:

1. Wuxuu sameeyaa hubin kama dambays ah.
2. Wuxuu dib u xisaabiyaa dhibcaha iyo kaalmaha server-ka.
3. Wuxuu kaydiyaa Best Student iyo Best Xiriiriye.
4. Wuxuu xiraa xogta Round-ka.
5. Wuxuu isla markiiba natiijada u beddelaa Published/Public.
6. Wuxuu ogeysiiyaa in natiijada la daabacay.

**Looma baahna tallaabo kale oo Approve ah.** Submit-ka Final-ka ah ayaa noqda daabacaadda natiijada. Taas ayaa ka duwan Submit-ka fasal keliya, kaas oo xogta u dira Finalization laakiin aan weli natiijada oo dhan public ka dhigin.

### 9.5 Xogta public-ka ah

Natiijada la daabacay waxay muujin kartaa:

- Round-ka iyo taariikhdiisa
- Dhibcaha guud ee afarta fasal
- Kaalmaha iyo billadaha
- Fasalka aan billad helin
- Best Student iyo fasalkiisa
- Best Xiriiriye iyo fasalkiisa
- Tirada ka-qaybgalka guud ee ardayda iyo Xiriiriyeyaasha haddii Admin-ku oggolaado

Xogta gaarka ah ee ardayda kale (tusaale rating-kooda qof-qof, Student ID, raadinta iyo taariikhda gaarka ah) default ahaan public ma aha. Admin-ku wuxuu dejin karaa waxa si gaar ah loo muujinayo, si loo ilaaliyo xogta ardayda.

### 9.6 Dib-u-furista

Round Published ah waxaa dib u furi kara Admin keliya. Waa inuu qoraa sababta. System-ku wuxuu kaydiyaa:

- Yaa dib u furay
- Goorta
- Sababta
- Xogtii hore iyo xogta cusub

Marka dib loo furo, natiijadii hore waa in taariikh ahaan la ilaaliyaa. Marka xogta la saxo, Final Submit cusub ayaa natiijada mar kale Publish-gareynaya.

---

## 10. Natiijada guud ee Mawsimka

Marka Round-yada Mawsimka la dhammeeyo, system-ku wuxuu soo saaraya Season Summary.

### 10.1 Isugeynta dhibcaha

Haddii dhammaan Round-yadu leeyihiin total isku mid ah (tusaale 30), Season Score waa wadarta dhibcaha Round-yada la Publish-gareeyay.

Haddii `round_total` uu Round ilaa Round is beddelo, system-ku wuxuu adeegsanayaa dhibco la caadiyeeyay:

`normalized_round_score = class_total / round_total`

Season Score = wadarta normalized scores ee Round-yada la Publish-gareeyay, ama hab kale oo Admin-ku doorto ka hor Mawsimka. Habka la doortay waa in Mawsimka lagu kaydiyaa oo aan gadaal si qarsoodi ah loo beddelin.

### 10.2 Warbixinta Mawsimka

- Fasallada iyo wadarta dhibcahooda
- Tirada 🥇, 🥈, 🥉 ee fasal kasta
- Tirada Round-yada la galay/Absent
- Celceliska dhibcaha
- Kala-horreynta guud
- Ardayda ugu wanaagsan Round kasta
- Xiriiriyeyaasha ugu wanaagsan Round kasta
- Taariikhda ka-qaybgalka arday kasta

### 10.3 Mawsim cusub iyo Archive

- Mawsim dhammaaday waxaa la geliyaa Archived.
- Archive ma tirtirayo wax xog ah.
- Mawsim cusub wuxuu helayaa Round-yo cusub iyo settings cusub.
- Ardayda iyo fasallada aasaasiga ah waa la sii isticmaali karaa, laakiin ka-qaybgalka Round-yadii hore laguma darin xogta Round-ka cusub.

---

## 11. Habka xaaladaha (Workflow States)

### 11.1 Round status

`Draft → Open → In Progress → Ready for Finalization → Published`

Haddii Admin dib u furo:

`Published → Reopened → In Progress/Ready for Finalization → Published`

Round sidoo kale wuxuu geli karaa `Archived` marka Mawsimka la archive-gareeyo.

### 11.2 Class status ee Round

- `Not Started`
- `In Progress`
- `Submitted`
- `Absent` (Admin only)

Ma jiro `Approved` status. Waxaa laga saaray sababta oo ah mulkiiluhu ma rabo approval step ka hor public result.

### 11.3 Student Marks status

- `Draft`
- `Submitted`
- `Reopened` (haddii qof Edit leh ama Admin fasaxo ka hor Final Submit)

Class Marks iyo Student Marks waa la Submit-gareyn karaa si gooni ah, laakiin Finalization-ka Round-ku wuxuu sugayaa in labaduba dhammaadaan.

---

## 12. Xogta database-ka iyo xiriirrada

Agent-ku wuu hagaajin karaa magacyada tables-ka, laakiin waa inuu ilaaliyaa xiriirrada iyo xeerarka uniqueness-ka. Tusaalaha schema-ga:

### 12.1 Tables muhiim ah

- `users`: id, login_id, name, password_hash, role, status, must_change_password.
- `teacher_permissions`: user_id, permission_view, permission_add, permission_edit, permission_finalize, allowed_class_ids, allowed_round_ids, own_class_id, can_score_own_class.
- `seasons`: id, name, rounds_planned, settings_snapshot, status, created_by, created_at.
- `classes`: id, name, grade_number, active.
- `students`: id, student_code, full_name, class_id, active, deleted_at, created_by.
- `rounds`: id, season_id, round_number, date, status, settings_snapshot, finalizer_user_id, published_at, published_by.
- `round_criteria`: id, round_id, label, deduction_points, sort_order.
- `round_class_results`: id, round_id, class_id, status, start_at, end_at, manual_time_override, manual_time_reason, judge_mark, criteria_deduction, time_deduction, system_score, class_total, rank, medal, submitted_by, submitted_at.
- `round_criteria_results`: id, round_id, class_id, criterion_id, result (fulfilled/not_fulfilled), set_by, set_at.
- `round_student_participation`: id, round_id, class_id, student_id, rating (1/2/3), participated, is_xiriiriye, selected_by, selected_at, submitted_by, submitted_at.
- `round_best_student`: round_id, student_id, selected_by, selected_at, no_award, no_award_reason.
- `round_best_xiriiriye`: round_id, student_id, selected_by, selected_at, no_award, no_award_reason.
- `audit_log`: id, actor_user_id, action, entity_type, entity_id, before_json, after_json, reason, created_at.
- `locks`: round_id, class_id, module, user_id, expires_at.
- `app_settings`: setting_key, setting_value, updated_by, updated_at.

### 12.2 Database constraints

- `students.student_code` unique.
- `round_class_results` unique `(round_id, class_id)`.
- `round_student_participation` unique `(round_id, student_id)` si ardayga laba jeer hal Round loogu tirin waayo.
- Hal Xiriiriye oo firfircoon oo fasal kasta u jira Round kasta: unique `(round_id, class_id)` ee representative assignment.
- Best Student hal qof oo keliya Round kasta.
- Best Xiriiriye hal qof oo keliya Round kasta.
- Student-ka la doortay waa inuu ka tirsan yahay class_id-ga record-ka; xaqiijintaas backend-ku sameeyo.
- Finalizer-ka Round-ka waa inuu yahay user active ah oo haysta Add iyo permission finalize.
- Macallin aan fasax u lahayn round/class ma akhrin karo ama ma beddeli karo xogtaas.

### 12.3 Taariikh iyo tirtirid

- Xogta arday iyo natiijooyin hore laguma tirtiri karo hard delete haddii ay ku xiran yihiin Round la bilaabay ama la dhammeeyay.
- Isticmaal soft delete/Archive/Recycle Bin halka ay ku habboon tahay.
- Xogta Published waa in la ilaaliyo; isbeddelku wuxuu u baahan yahay Admin Reopen iyo Audit Log.

---

## 13. Hubinta amniga iyo saxnaanta

- Backend-ka ayaa xaqiijiya role, permission, class scope iyo round scope codsi kasta.
- Ha ku tiirsanaan qarin badhan oo frontend ah oo keliya.
- Password-yada si ammaan ah u hash-garee; ha kaydin plain text.
- Isticmaal session ammaan ah, rate limiting iyo account suspension marka loo baahdo.
- Xogta ardayda ha noqon mid si aan loo baahnayn public u muuqata.
- Dhammaan mutation-yada muhiimka ah (Create, Update, Submit, Final Submit, Reopen, Delete/Restore) geli Audit Log.
- Xisaabta dhibcaha iyo ranking-ka server-ka ku celi; ha aqbalin total ama rank uu browser-ku si toos ah u soo diro.
- Isticmaal database transaction marka Final Submit la sameynayo, si aan xaalad nus-dhammaystiran u dhicin.
- Submit-ka ha noqdo idempotent: taabasho laba jeer ah ama retry network ah ma abuuri karto natiijo labaad.
- Isticmaal locking/versioning si laba macallin aysan isku mar ugu qorin xog isku mid ah iyagoo is dul saaran.
- Backup iyo restore procedure waa in la diyaariyaa.

### 13.1 Internet go'itaanka

Haddii suurtagal tahay, geli draft auto-save iyo offline queue:

- Draft-yada Student Marks iyo Class Marks si ku-meel-gaar ah mobile-ka ha ugu kaydsamaan.
- Marka internetku soo noqdo, xogta si ammaan ah ha ula sync-gareyso server-ka.
- Tus xaaladda Saved / Pending / Failed.
- Haddii xog isku dhacdo, ha overwrite-gareyn midkood si qarsoodi ah; muuji conflict oo Admin/authorized user ha go'aamiyo.
- Final Submit/Publish laguma samayn karo offline.

---

## 14. Shaashadaha shaqo ee loo baahan yahay (functions only)

Qaybtani waxay qeexaysaa qaybaha iyo waxa ay qabanayaan; ma qeexayso design-ka ama qaabka muuqaalka.

### Admin functions

1. **Admin Dashboard:** xaaladda Mawsimka, Round-ka furan, afarta fasal, xogta la gudbiyay, kuwa dhiman, ka-qaybgalka, dhibcaha iyo digniinaha.
2. **Seasons:** abuur, wax ka beddel ka hor bilow, dhammaystir, archive iyo summary.
3. **Classes:** afarta fasal iyo xogtooda.
4. **Students:** Create, search, edit, move class, deactivate, restore, CSV import/export.
5. **Teachers & Permissions:** Create teacher, reset password, suspend, View/Add/Edit/Finalize, class/round scope.
6. **Round Setup:** number/date, target time, rates, tolerance, cap, 3–4 criteria, point validation, four class settings, Xiriiriye assignments, Finalizer, Open.
7. **Live Round Monitoring:** fasal kasta xaaladdiisa, user-ka xogta gelinaya, Submitted/Absent, ka-qaybgalka ardayda iyo Xiriiriyeyaasha.
8. **Class Results Review:** dhibcaha shuruudaha, waqtiga, 1–5, xisaabta system-ka iyo total-ka; admin edit + reason.
9. **Finalization:** liiska Best Student, liiska Xiriiriyeyaasha, tie resolution, no-award exception, Final Submit.
10. **Published Results:** Round results iyo taariikhda la daabacay.
11. **Season Summary:** cumulative results, medals, participation.
12. **Exports:** PDF/Excel/CSV ee Round, Mawsim, students iyo participation.
13. **Audit Log / Recycle Bin / Backup / Settings.**

### Teacher functions

1. **Login:** login ID + password; password beddel haddii markii koowaad la siiyay.
2. **Teacher Home:** fasallada/Round-yada loo fasaxay, shaqada dhiman iyo natiijooyinka public-ka ah.
3. **Enter Marks:** Student Marks, Class Marks iyo Rounds.
4. **Student Marks:** raadinta arday jira, rating Low/Medium/Good, Xiriiriye designation/participation, Submit.
5. **Class Marks:** Start/End, criteria results, Judge Mark 1–5, preview, Submit.
6. **Finalization:** kaliya macallinka loo magacaabay Finalizer-ka Round-ka ayaa arki kara/select samayn kara Best Student iyo Best Xiriiriye, kadib Final Submit.
7. **Public Results:** View permission wuxuu arki karaa xogta la daabacay oo keliya.

---

## 15. Warbixinno iyo Export

System-ku waa inuu soo saari karaa:

- Round result: afarta fasal, dhibcaha, time deduction, criteria deduction, Judge Mark, total, rank, medal.
- Round participation: ardayda soo bandhigtay, rating, Xiriiriye iyo xaaladdiisa.
- Best Student iyo Best Xiriiriye ee Round kasta.
- Student history: dhammaan Round-yada ardaygu ka qaybgalay iyo tirada guud.
- Xiriiriye history: Round-yada uu Xiriiriye ka ahaa iyo ka-qaybgalka.
- Season summary: dhibcaha, billadaha iyo kala-horreynta fasallada.
- Audit Log report.

Export-ka waa inuu la mid noqdaa xogta database-ka iyo natiijada shaashadda. Ha ku darin xog aan user-ku oggolaansho u lahayn.

---

## 16. Tijaabooyinka qasabka ah (Acceptance Tests)

Agent-ku waa inuu dhisaa unit tests iyo end-to-end tests ka hor inta uusan sheegin in shaqadu dhammaatay.

### 16.1 Xisaabta

Default test setup: total 30, judge max 5, system total 25, criteria 7+7+7, time cap 4, target 15 minutes.

1. Dhammaan shuruudaha ✔, 15:00, Judge Mark 5 → system 25, total 30.
2. Hal shuruud oo 7 dhibcood ah ✖, 15:00, Judge Mark 4 → system 18, total 22.
3. Dhammaan ✔, 17:00, over_rate 1, Judge Mark 3 → time deduction 2, system 23, total 26.
4. Dhammaan ✔, 12:00, under_rate 0.5, Judge Mark 5 → time deduction 1.5, system 23.5, total 28.5.
5. Dhammaan ✔, 25:00, over_rate 1, time cap 4, Judge Mark 2 → time deduction 4, system 21, total 23.
6. Criteria deduction + time deduction haddii ay ka badan yihiin 25 → system score 0; total kama yaraanayo 1 haddii Judge Mark ugu yaraan 1 yahay.
7. Start ka dambeeya End → Submit waa la diidayaa ilaa manual override sax ah la sameeyo.
8. Criteria jawaab `Sugaya` ah → Submit waa la diidayaa.
9. `sum(criteria_points) + time_cap` oo aan la mid ahayn 25 → Round Open waa la diidayaa.
10. Round 17 daqiiqo ah iyo rate 2 → 4 dhibcood ayaa la jaraa ka hor cap; cap ayaa xaddidaya haddii uu ka hooseeyo.

### 16.2 Ranking

1. Total-ka ugu sarreeya wuxuu helayaa kaalinta 1aad.
2. Kaalmaha 1, 2, 3 waxay helayaan billadaha; kaalinta 4aad billad ma hesho.
3. Tie-breaker-ku wuxuu raacayaa nidaamka Qaybta 8.2.
4. Tie aan la xallin → Final Submit waa la diidayaa.
5. Absent → total 0, Judge Mark ma jiro, billad ma helo.

### 16.3 Arday iyo Xiriiriye

1. Macallin fasalka 4aad loo fasaxay ma raadin karo ama dooran karo arday fasalka 5aad.
2. Magac ama ID search wuxuu soo saaraa ardayda fasalka la doortay oo keliya.
3. Arday aan jirin → Student not found; teacher ma abuuri karo account.
4. Isla arday laba jeer isla Round → participation record labaad waa la diidayaa.
5. Rating Low=1, Medium=2, Good=3 si sax ah ayuu u kaydsamaa.
6. Best Student candidate list wuxuu ka kooban yahay Good oo keliya.
7. Xiriiriye kasta waa inuu ka tirsan yahay fasalkiisa.
8. Fasalka + Round waxaa u jiri kara hal Xiriiriye firfircoon oo keliya.
9. Best Xiriiriye list wuxuu ka kooban yahay Xiriiriyeyaasha dhab ahaan ka qaybgalay oo keliya.
10. Afar Xiriiriye oo soo xaadiray → count 4/4; saddex soo xaadiray → 3/4.
11. Ka-qaybgalka ardayga waxaa lagu tiriyaa hal mar Round kasta.

### 16.4 Ogolaanshaha

1. View teacher ma geli karo Enter Marks, API-ga ama URL toos ah.
2. View teacher wuxuu arki karaa natiijada Published oo keliya.
3. Add teacher wuxuu geli karaa 1–5, Student Marks iyo Class Marks ee loo fasaxay.
4. Add teacher ma abuuri karo Round, criteria ama student record.
5. Edit lama siin karo user aan Add haysan.
6. Edit teacher wuxuu sixi karaa xogta la oggolaaday ka hor Final Submit; wax kasta Audit Log ha galaan.
7. Teacher aan Finalizer ahayn ma samayn karo Final Submit.
8. Finalizer teacher waa inuu haystaa Add + Finalize permission + round assignment.
9. Admin wuxuu awood u leeyahay dhammaan hawlaha.
10. Backend-ka ayaa diidaya codsi kasta oo ka baxsan ogolaanshaha xitaa haddii frontend-ka la hareer maro.

### 16.5 Publish iyo taariikh

1. Final Submit ma shaqaynayo haddii fasal ka mid ahi aanu Submitted ama Absent ahayn.
2. Final Submit ma shaqaynayo haddii Best Student/Best Xiriiriye loo baahan yahay balse aan la dooran ama no-award aan la diiwaangelin.
3. Final Submit wuxuu isla markiiba Published ka dhigaa natiijada; tallaabo Approve ma jirto.
4. View users waxay arkaan xogta kaddib Publish oo keliya.
5. Reopen waxaa samayn kara Admin keliya, sabab iyo Audit Log leh.
6. Refresh, logout/login ama qalab kale marka la isticmaalo, xogtu waa inay database-ka ka muuqataa si isku mid ah.
7. Round iyo Season exports waa inay la mid yihiin natiijada kaydsan.

---

## 17. Marxaladaha dhismaha

Agent-ku ha ku dhiso marxalad-marxalad. Marxalad kasta waa inay leedahay tests guulaystay ka hor inta aan tan xigta loo gudbin.

### Marxalad 1 — Fahamka mashruuca iyo aasaaska

- Baadh workspace-ka iyo technology-ga la heli karo.
- Haddii project hore jiro, ilaali xogta iyo shaqada jirta; ha tirtirin ama ha reset-gareyn database.
- Haddii project cusub yahay, samee foundation, environment config, database connection, migrations, lint/test iyo README.
- Samee `DECISIONS.md` iyo `SUGGESTIONS.md`.
- Dhammee marka app-ku socdo, DB ku xiran tahay, migration/seed la tijaabiyay.

### Marxalad 2 — Database iyo Auth

- Samee users, roles, permissions, sessions iyo password hashing.
- Samee tables-ka fasallada, ardayda, seasons iyo rounds.
- Samee server-side permission guard.
- Tijaabi Admin, View, Add, Edit iyo Finalizer.

### Marxalad 3 — Xisaabta (engine ka hor UI)

- Samee pure functions: `calculateTimeDeduction`, `calculateCriteriaDeduction`, `calculateSystemScore`, `calculateClassTotal`, `rankClasses`, `calculateSeasonSummary`.
- Ku dar unit tests-ka Qaybta 16.
- UI iyo database ha ku dhex qasin engine-ka xisaabta.

### Marxalad 4 — Admin data management

- CRUD/soft delete ee ardayda, fasallada, macallimiinta iyo ogolaanshaha.
- Student ID automatic unique sequence.
- Search, transfer class, archive iyo restore.
- Audit Log.

### Marxalad 5 — Mawsim iyo Round setup

- Abuur Mawsim, tirada Round-yada iyo settings.
- Abuur Round, criteria, target time, penalty rates, grace, time cap.
- Hubi 25-point allocation.
- Dooro afarta Xiriiriye (ama dejin habka lagu dooranayo) iyo macallinka Finalizer-ka.
- Open Round kadib validation oo keliya.

### Marxalad 6 — Teacher Enter Marks

- Student Marks: search, select existing student, rating, Xiriiriye, participation.
- Class Marks: Start/End, criteria ✔/✖, Judge Mark 1–5, preview iyo Submit.
- Scope restriction iyo permission checks.
- Draft save, duplicate prevention, version/locking.

### Marxalad 7 — Results engine iyo Live monitoring

- Server-side score calculations.
- Class ranking, medals, absent handling iyo tie resolution.
- Dashboard-ka Admin-ka ha muujiyo fasallada Submitted/Absent iyo kuwa dhiman.

### Marxalad 8 — Finalization iyo Publish

- Best Student candidate list: Good students only.
- Best Xiriiriye candidate list: participating representatives only.
- Finalizer/Admin selection.
- Final Submit oo transaction ah, isla markiiba Published ka dhigaya.
- Reopen admin-only + reason + audit.

### Marxalad 9 — Mawsim summary iyo Export

- Season score, medals, ranks, participation history.
- PDF/Excel/CSV export.
- Archive iyo new season.

### Marxalad 10 — Adkeyn iyo tijaabo dhammeystiran

- Security review, permissions tests, database constraints, concurrency, backup/restore.
- Mobile/offline drafts haddii ay suuragal tahay.
- End-to-end test: Mawsim leh 6 Round, afarta fasal, arday, Xiriiriye, natiijo iyo Final Submit.
- Ku tijaabi browser refresh, logout/login iyo users kala permission ah.

### Marxalad 11 — Handover

- README iyo setup guide.
- Admin guide iyo Teacher guide oo Af-Soomaali ah.
- `.env.example` iyo deployment instructions.
- Liiska tests la fuliyay, natiijooyinkooda iyo wax kasta oo aan dhammaystirnayn.

---

## 18. Xeerarka agent-ka marka uu shaqaynayo

1. Dukumentigan u qaado source of truth ee shaqada system-ka.
2. Ha ka leexan xeerarka dhibcaha, permissions, student participation iyo Final Submit adigoon go'aan cad ka helin milkiilaha.
3. Ha dhisin xog demo ah oo lagu khaldi karo xog dhab ah. Seed demo haddii loo baahdo si cad u calaamadee, si fududna ha loo tirtiri karo.
4. Ha samayn badhamo aan shaqayn, fake data, ama button kaliya muuqda.
5. Hawl kasta oo xog beddelaysa waa inay server-ka ku kaydsantaa oo ay sii jirtaa marka page refresh ama login cusub la sameeyo.
6. Ha ku xisaabin dhibcaha frontend-ka oo keliya.
7. Ha gelin approval step; Final Submit ayaa Publish sameynaya.
8. Ha u oggolaan macallin inuu arday cusub abuuro gudaha Enter Marks.
9. Ha tirin arday laba jeer hal Round.
10. Ha tirtirin xog taariikhi ah.
11. Haddii faahfaahin aan dukumentigan ku caddayn, ku qor `DECISIONS.md`; samee doorashada ugu ammaan badan ee ku habboon, hana qarin mala-awaalka.
12. Fikrado cusub oo aan muhiim u ahayn shuruudaha hadda jira ku qor `SUGGESTIONS.md`; ha ka dhigin shaqo dheeraad ah oo mashruuca dib u dhigta.
13. Marxalad kasta kadib qor waxa la dhammeeyay, tests-ka la orday, waxa harsan iyo khataraha.
14. Ha sheegin in wax la dhammeeyay ilaa tijaabada ku habboon ay guulaysato.

---

## 19. Go'aamada si ula kac ah loo dejiyay iyo kuwa la beddeli karo

### Go'aamo la hubo

- Afarta fasal waa 4aad, 5aad, 6aad iyo 7aad.
- Round kasta afarta fasal ayaa la qiimeeyaa.
- Default 30 dhibcood: 25 system + 5 Judge Mark.
- 1–5 waxaa gelinaya Admin ama macallin Enter Marks loo fasaxay.
- 3–4 shuruudood ayaa Round kasta la dejinayaa.
- Waqtiga caadiga ahi waa 15 daqiiqo; overtime iyo undertime rates Admin ayaa dejinaya.
- Student rating: Liita=1, Dhexe=2, Fiican=3.
- Student rating kuma darsamayso dhibcaha fasalka.
- Best Student waxaa laga dooranayaa ardayda lagu qiimeeyay Fiican oo keliya.
- Best Xiriiriye waxaa laga dooranayaa Xiriiriyeyaasha dhab ahaan ka qaybgalay.
- System-ku musharraxiinta ayuu soo saarayaa; qofka guulaysta waxaa doorta macallinka Finalizer-ka ah ama Admin.
- Final Submit ayaa isla markiiba Publish sameynaya; ma jiro Approval step gooni ah.
- View wuxuu arkaa natiijooyinka la daabacay oo keliya.
- Edit waxaa la siin karaa oo keliya macallin Add haysta.
- Ardayda hal mar ayaa la diiwaangeliyaa; macallinku wuxuu dooran karaa arday jira oo keliya.

### Dejimo Admin-ku beddeli karo ka hor Open

- Tirada Round-yada ee Mawsimka (default 6).
- Round total (default 30) iyo Judge max (default 5).
- Shuruudaha iyo dhibcaha laga jarayo.
- Target time (default 15 minutes).
- Overtime rate, undertime rate, grace seconds iyo time cap.
- Macallinka Finalizer-ka ah.
- Fasallada/Round-yada macallin geli karo.
- Public fields ee natiijada la daabacayo.

### Default operational policy (Admin-ku wuu beddeli karaa ka hor Round-ka koowaad)

- `over_rate = 1` point/minute.
- `under_rate = 0.5` point/minute.
- `grace_seconds = 0`.
- `time_cap = 4` haddii shuruudaha kale wadartoodu tahay 21.
- Hal macallin Finalizer ah Round kasta; haddii aan la magacaabin Admin ayaa Final Submit sameynaya.
- Tie-breaker: Judge Mark, time deduction, criteria failures, kadib Admin decision.

**Dhamaadka dukumentiga.**
