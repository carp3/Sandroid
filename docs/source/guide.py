# Builds assembly-guide.md and assembly-guide.html from one source. Pictures: images/<id>.jpg
# Run in the docs folder: python3 source/guide.py && node source/pdf.mjs   (pdf.mjs needs playwright-core)
import html,re,sys
T="Sandroid assembly guide"
INTRO="Sandroid is a small 3D-printed table that draws in sand. Two motors under the tray move a magnet, and the magnet pulls a steel ball through the sand. This guide shows the version with ball bearings."
NOTE="**Status:** the design is checked for collisions on the computer. The bearing version has not been built and tested yet, so test-print the sleeve and the bearing test piece first."
PRINT=[("Shell","shell.stl",1,"As it lies in the file. No supports."),("Tray","tray.stl",1,"No supports."),("Central gear","elbow_drive.stl",1,"No supports."),("Lower arm","lower_arm.stl",1,"Snap off the small support foot under the tab afterwards."),("Upper arm","upper_arm.stl",1,"No supports."),("Sleeve","sleeves.stl",1,"Prints three sizes. Use the one that fits your post."),("Gear spacer","gear_spacer.stl",1,""),("Elbow foot and elbow ring","elbow_spacers.stl",1,"Two tiny parts. Print them slowly."),("Bearing test","bearing_test.stl",1,"Print this first. It only checks the fit.")]
BUY=[("Movement",[("2","Stepper motor 28BYJ-48, 5 V, with ULN2003 driver board"),("2","GT2 pulley, 20 teeth, 5 mm hole, with 2 grub screws each"),("3","Closed GT2 belt, 6 mm wide: 122 mm, 158 mm and 200 mm"),("2","Ball bearing 6702ZZ, 15 × 21 × 4 mm"),("2","Ball bearing 6705ZZ, 25 × 32 × 4 mm"),("2","Ball bearing 693ZZ, 3 × 8 × 4 mm"),("1","Magnet, 15 mm across, 4.5 mm high"),("1","Steel ball, 8 mm")]),
("Electronics",[("1","ESP32 board, NodeMCU-32S style, 4 MB"),("2","Slot sensor with LM393 chip, two screw holes 15 mm apart"),("1","Barrel jack 5.5 × 2.1 mm for a panel, with washer and nut"),("1","5 V power supply, 2 A or more, + in the centre"),("1","Power board, made from perfboard (see the end of this guide)"),("","Wire: red 0.8 m, black 1.3 m, orange 0.4 m, green 0.4 m, blue 0.7 m")]),
("Screws and small parts",[("4","M3×8 screw, for the sensors"),("4","M3×10 screw, for the motors"),("1","M3×16 socket-head screw, for the elbow"),("9","M3 nut"),("4","M3 washer, 9 mm wide"),("6","Small cable tie: 2 for the drivers, 4 for the wires"),("130 g","Fine dry sand, 0.1 to 0.3 mm")])]
TOOLS="Screwdriver, 2.5 mm hex key, small hex key for the grub screws, soldering iron, crimping tool, multimeter, scissors or side cutter."
S=[("Prepare",[
 ("Mount the power jack",["01a","01b"],["Push the jack through the round hole from outside.","Put the washer on from inside, then the nut. Tighten the nut."],""),
 ("Drop in the ESP32",["02"],["Lay it in the frame with the chip side down and the pins up.","The USB port faces the opening in the wall."],""),
 ("Seat both motor drivers",["03"],["Set each board into its four corners.","Pull one cable tie through the slots beside each board and close it over the board. Cut off the end."],""),
 ("Screw on the two slot sensors",["04a","04b"],["Hold each sensor against its plate, with the fork towards the centre.","Use two M3×8 screws and two nuts for each sensor. Tighten them lightly: you may need to move the sensors later."],""),
 ("Fit a pulley on each motor",["05"],["Slide the pulley on with the thick hub towards the motor. Leave about 2 mm of space above the motor.","Tighten both grub screws. One of them should press on a flat side of the shaft."],""),
 ("Lower the motors in",["06a","06b"],["Slide a nut into the side pocket of each post.","Lower the motors in, with the wires towards the outer wall.","Add a washer and an M3×10 screw on each side. Leave them slightly loose: you'll tension the belts in step 19."],"")]),
("Wiring",[
 ("Add the power board",["07"],["Cover the solder side with an insulating pad or tape.","Fix the board at the back, behind the elbow sensor. The 5 V and 3.3 V side faces the front."],""),
 ("Connect the motors",["08"],["Connect the ESP32 to both drivers with eight blue wires, 90 mm each (see the table).","Plug in both motor cables. Lead them along the outer wall."],"@motor"),
 ("Connect 5 V and ground",["09"],["Connect the jack to the power board, then the power board to both drivers and the ESP32.","**Leave the wire on the ESP32's 5V pin off for now.** You'll measure the voltage first, in step 20."],"@power"),
 ("Connect the sensors",["10a","10b"],["The sensors get 3.3 V from the ESP32, through the power board.","**Never connect them to 5 V.** The ESP32's inputs can't take it. Leave the sensor pin A0 empty."],"@sens"),
 ("Tie the wires down",["11"],["Tie the bundle at the points A, B, C and D.","Keep all wires low in the middle. The big gear turns 26 mm above the inside floor, so stay below 24 mm there."],"")]),
("Arms and bearings",[
 ("Slide the sleeve onto the post",["12"],["Try the three sleeves. Use the one that slides on by hand and doesn't wobble.","The wider ring goes down. **Don't use grease:** the sleeve doesn't turn, and the bearings are already greased."],""),
 ("Press the bearings into the central gear",["13a","13b"],["Work from below: first bearing, then the gear spacer, then the second bearing.","Press only on the outer ring of the bearing, straight and by hand."],""),
 ("Set the central gear on the sleeve",["14","14b"],["Lower the gear onto the sleeve. It must spin freely.","Put the 158 mm belt around the gear and the pulley of motor 2."],""),
 ("Prepare the lower arm",["15a","15b"],["Press one 6705ZZ in from below and one from above.","Push an M3 nut into the slot under the end of the arm. It can slide, but it can't turn."],""),
 ("Slide on the lower arm",["16a","16b"],["Lower the arm onto the central gear.","Put the 200 mm belt around the arm and the pulley of motor 1."],""),
 ("Prepare the upper arm",["17a","17b"],["Press one 693ZZ in from below.","From above, drop in the elbow ring, then press in the second 693ZZ.","Push the magnet into its pocket from below. If it's loose, use a small drop of glue."],""),
 ("Join the two arms",["18a","18b"],["Put the elbow foot on the hole at the end of the lower arm.","Lay the 122 mm belt around the small gear in the centre.","Set the upper arm on the foot and put the belt around its gear.","Push the M3×16 screw through both bearings and turn it into the nut. Don't tighten it fully yet."],""),
 ("Tension the belts",["19a","19b"],["Slide both motors outwards until the belts are straight, then tighten their screws.","Pull the upper arm outwards to tension the small belt, then tighten the elbow screw.","The belts should be just tight enough not to skip. Too tight makes the motors work harder.","Turn both arms through a full circle by hand. Nothing may touch a wire or a sensor."],"")]),
("First start",[
 ("Plug it in",["20"],["**With no power connected,** load the firmware over the ESP32's own USB port, then unplug the USB cable.","Plug in the 5 V supply and measure at the power board: IN + to IN − must show about 5 V, and 3.3 V to GND must show 0 V.","Unplug it, connect the ESP32's 5V wire, and plug the supply in again."],"!**5 V only, with + in the centre.** A 12 V adapter fits the same jack, but it destroys the electronics."),
 ("Find the home position",["21"],["Connect your phone to the Wi-Fi **Sandroid** and follow the setup page. Then open `http://sandroid.local`.","Open **Motors and calibration** and follow its three steps.","Tap **Home**. Both arms turn until the sensors see their tabs. If something doesn't move, use the **Motor and sensor test** on the same page."],""),
 ("Tray, sand, ball",["22a","22b"],["Set the tray on the ribs.","Pour in about 130 g of sand and level it. It should be about 3 mm deep.","Place the ball above the magnet and draw your first pattern."],"")])]
CB,CR,CK,CO,CG='#2c74dd','#d8352a','#26282c','#f08322','#2f9e4c'
W={"@motor":[(16,'ESP32 32','Driver 1 IN1',CB,90),(17,'ESP32 33','Driver 1 IN2',CB,90),(18,'ESP32 25','Driver 1 IN3',CB,90),(19,'ESP32 26','Driver 1 IN4',CB,90),(20,'ESP32 19','Driver 2 IN1',CB,90),(21,'ESP32 18','Driver 2 IN2',CB,90),(22,'ESP32 5','Driver 2 IN3',CB,90),(23,'ESP32 17','Driver 2 IN4',CB,90)],
"@power":[(1,'Jack +','Board IN +',CR,150),(2,'Jack −','Board IN −',CK,180),(3,'Board 5 V','ESP32 5V',CR,230),(4,'Board GND','ESP32 GND',CK,260),(6,'Board 5 V','Driver 1 +',CR,230),(7,'Board GND','Driver 1 −',CK,260),(8,'Board 5 V','Driver 2 +',CR,230),(9,'Board GND','Driver 2 −',CK,260)],
"@sens":[(5,'ESP32 3V3','Board 3.3 V',CO,200),(10,'Board 3.3 V','Sensor 1 VCC',CO,110),(11,'Board GND','Sensor 1 GND',CK,150),(12,'ESP32 34','Sensor 1 D0',CG,200),(13,'Board 3.3 V','Sensor 2 VCC',CO,110),(14,'Board GND','Sensor 2 GND',CK,150),(15,'ESP32 35','Sensor 2 D0',CG,200)]}
CN={CB:'blue',CR:'red',CK:'black',CO:'orange',CG:'green'}
FIX=[("An arm turns the wrong way","Switch on “Reversed” for that arm under Motors and calibration."),("A sensor never sees its tab","Check that the tab passes through the middle of the fork. Move the sensor in its slots, or stick aluminium foil flat on the tab. The foil must not stick out."),("A motor hums but doesn't turn","Loosen the belt a little and turn the gear by hand. If it moves easily, lower the motor speed."),("An arm feels stiff","The bearing may be pressed in crooked, or the wrong ring was pressed. Take it out and press it in straight."),("The ball jerks","Lay a thin, smooth plastic sheet on the tray, under the sand, and test by hand with the magnet.")]
APP=[("wire-routing","Wire routes, seen from above, with the cutting list"),("wiring","Wiring diagram"),("power-board","Power board"),("esp32-pinout","ESP32 pins as they lie in the shell"),("bearings","Cut through the middle: where every bearing sits")]
CRED=["28BYJ-48 motor and ULN2003 driver models in the pictures: mgesteiro, FreeCAD-models, CC BY-SA 4.0 (recoloured)","NodeMCU-32S model in the pictures: jason9075, esp32-overview, MIT License"]
pic=lambda i:f'{"images" if i=="bearings" else "wiring"}/{i}.png'
# ---------- markdown ----------
m=[f"# {T}\n",f"![The finished table](images/22b.jpg)\n",INTRO+"\n",NOTE+"\n","## What you need\n","![All parts](images/00-parts.jpg)\n","### Printed parts\n","| Part | File in `design/print` | Note |","|---|---|---|"]+[f"| {a} | `{b}` | {d} |" for a,b,c,d in PRINT]+[""]
for h,L in BUY: m+=[f"### {h}\n","| Pieces | Part |","|---|---|"]+[f"| {a} | {b} |" for a,b in L]+[""]
m+=["### Tools\n",TOOLS+"\n"]; n=0
for h,L in S:
    m.append(f"## {h}\n")
    for t,im,st,x in L:
        n+=1; m.append(f"### {n}. {t}\n"); m+=[f"![Step {n}](images/{i}.jpg)" for i in im]+[""]+[f"- {q}" for q in st]+[""]
        if x[:1]=='@': m+=["| Wire | From | To | Colour | Length (mm) |","|---|---|---|---|---|"]+[f"| {a} | {b} | {c} | {CN[d]} | {e} |" for a,b,c,d,e in W[x]]+[""]
        if x[:1]=='!': m+=["> "+x[1:],""]
m+=["## If something doesn't work\n","| Problem | What to do |","|---|---|"]+[f"| {a} | {b} |" for a,b in FIX]+["","## Diagrams\n"]
for i,c in APP: m+=[f"### {c}\n",f"![{c}]({pic(i)})\n"]
m+=["## Credits\n"]+[f"- {c}" for c in CRED]+[""]; open('assembly-guide.md','w').write('\n'.join(m))
# ---------- html for the PDF ----------
def H(s): s=html.escape(s,quote=False); s=re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',s); return re.sub(r'`(.+?)`',r'<code>\1</code>',s)
css='''@page{size:A4;margin:13mm 14mm 15mm}*{box-sizing:border-box}body{font:10.6pt/1.45 "Avenir Next",Avenir,Helvetica,sans-serif;color:#12343a;margin:0}h1{font-size:34pt;margin:0 0 3mm;line-height:1.05}h2{font-size:20pt;margin:0 0 4mm;break-after:avoid}h3{font-size:12.5pt;margin:4mm 0 1.5mm;break-after:avoid}
p{margin:0 0 3mm}img{display:block;width:100%;border-radius:2.5mm}.cover img{margin:6mm 0}.note{background:#f6ecd6;border-radius:2.5mm;padding:3mm 4mm}.warn{background:#fbe3dc;border-radius:2.5mm;padding:2.5mm 4mm;margin:2mm 0 0}.page{break-before:page}table{border-collapse:collapse;width:100%;font-size:9.6pt}td,th{text-align:left;padding:1mm 2mm;border-bottom:.3mm solid #dde4e3;vertical-align:top}th{color:#5c7276;font-weight:600}td:first-child{white-space:nowrap}
.step{break-inside:avoid;margin:0 0 7mm}.sh{display:flex;align-items:center;gap:3mm;margin:0 0 2.5mm}.no{flex:none;background:#e2502a;color:#fff;font-weight:700;font-size:13pt;width:9.5mm;height:9.5mm;border-radius:50%;display:grid;place-items:center}.sh b{font-size:15pt}.im{display:grid;gap:3mm;grid-template-columns:1fr 1fr}.im.one{grid-template-columns:1fr}.step ul{margin:2.5mm 0 0;padding-left:5mm}.step li{margin:0 0 .8mm}.one-row{display:grid;grid-template-columns:1.12fr 1fr;gap:5mm;align-items:start}.one-row ul{margin-top:0}
.flow{margin-top:9mm}.w{font-size:9pt}.w td,.w th{padding:.7mm 1.2mm;white-space:nowrap}.w i{display:inline-block;width:6mm;height:1.6mm;border-radius:1mm;margin-right:2mm;vertical-align:middle}.need{display:grid;grid-template-columns:72mm 1fr;gap:7mm}code{font-size:.92em;background:#eef2f1;padding:0 1mm;border-radius:1mm}.app{break-inside:avoid;margin-bottom:5mm}.app h3{margin-top:0}.app img{border-radius:0}'''
o=[f'<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>{T}</title><style>{css}</style><body><section class="cover"><h1>Sandroid</h1><p style="font-size:16pt">Assembly guide, version with ball bearings</p><img src="images/22b.jpg"><p>{H(INTRO)}</p><p class="note">{H(NOTE)}</p></section>']
tab=lambda L:'<table>'+''.join(f'<tr><td>{a}</td><td>{H(b)}</td></tr>' for a,b in L)+'</table>'
o.append('<section class="page"><h2>What you need</h2><div class="need"><div><img src="images/00-parts.jpg"><h3>Tools</h3><p>'+TOOLS+'</p></div><div>'+''.join(f'<h3 style="margin-top:{0 if not k else 4}mm">{h}</h3>{tab(L)}' for k,(h,L) in enumerate(BUY))+'</div></div></section>')
o.append('<section class="page"><h2>Print these parts</h2><p>All parts print without supports, in PLA+ or PETG.</p><table><tr><th>Part</th><th>File</th><th>Note</th></tr>'+''.join(f'<tr><td>{a}</td><td><code>{b}</code></td><td>{H(d)}</td></tr>' for a,b,c,d in PRINT)+'</table><h3>Where every bearing sits</h3><img src="images/bearings.png"></section>'); n=0
for h,L in S:
    o.append(f'<section{" class=page" if h=="Prepare" else " class=flow"}><h2>{h}</h2>')
    for t,im,st,x in L:
        n+=1; ul='<ul>'+''.join(f'<li>{H(q)}</li>' for q in st)+'</ul>'; I=''.join(f'<img src="images/{i}.jpg">' for i in im); ext=''
        if x[:1]=='@': ext='<table class="w" style="margin-top:2mm"><tr><th>Wire</th><th>From</th><th>To</th><th>Colour</th><th>Length</th></tr>'+''.join(f'<tr><td>{a}</td><td>{b}</td><td>{c}</td><td><i style="background:{d}"></i>{CN[d]}</td><td>{e} mm</td></tr>' for a,b,c,d,e in W[x])+'</table>'
        if x[:1]=='!': ext=f'<p class="warn">{H(x[1:])}</p>'
        body=f'<div class="one-row"><div>{I}</div><div>{ul}{ext}</div></div>' if len(im)==1 and x[:1]!='@' else f'<div class="im">{I}</div>{ul}{ext}' if len(im)==2 else f'<div class="im one">{I}</div>{ul}{ext}' if False else f'<div class="one-row"><div>{I}{ul}</div><div>{ext}</div></div>'
        o.append(f'<div class="step"><div class="sh"><span class="no">{n}</span><b>{t}</b></div>{body}</div>')
    o.append('</section>')
o.append('<section class="flow"><h2>If something doesn\'t work</h2>'+'<table>'+''.join(f'<tr><td><b>{a}</b></td><td>{H(b)}</td></tr>' for a,b in FIX)+'</table></section><section class="page"><h2>Diagrams</h2>'+''.join(f'<div class="app"><h3>{c}</h3><img src="{pic(i)}"></div>' for i,c in APP[:-1])+'<h3>Credits</h3>'+''.join(f'<p>{c}</p>' for c in CRED)+'</section></body></html>')
open('assembly-guide.html','w').write(''.join(o)); print(n,'steps')
