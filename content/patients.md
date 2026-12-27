# Patients for the game "Save the Patient". For learning physiology, not for treating anyone.
# == id | who | module    @ 3D view    > story    # is the monitor: hr bp rr sat temp glu (ecg)    * clues    ? what is wrong    ! what helps    % monitor afterwards
$wire = hide mitral_valve tricuspid_valve papillary_muscles aortic_valve pulmonary_valve | ghost left_ventricle right_ventricle left_atrium right_atrium aorta pulmonary_artery pulmonary_veins svc ivc septum
$kidneys = hide liver stomach small_intestine large_intestine spleen pancreas gallbladder bile_duct muscles nerves

== asthma | Amina, 22 | lungs
@ body:chest | focus airways lung_l lung_r
> “I can’t get the air out!” It began while she was sweeping a dusty room.
# hr=124 bp=128/82 rr=32 sat=90 temp=36.8 glu=5.4
* Listen | A high whistle each time she breathes out.
* Look | She leans forward, and her shoulders lift with every breath.
* Test | She blows out at 40% of her normal speed.
?
+ The muscle around her airways has tightened
- Blood has filled up both of her lungs
- Her diaphragm has stopped working
: Air gets in, but it cannot get out through the narrow pipes, so it whistles.
!
+ An inhaler that relaxes airway muscle
- A sleeping tablet to calm her breathing
- A drip with three litres of water
: Salbutamol uses the same receptors as adrenaline, and the airway muscle lets go within minutes. A sedative could stop the breathing she needs.
% hr=102 bp=122/78 rr=19 sat=97

== bleed | Chidi, 31 | vessels
@ body:home | only heart arteries veins | ghost skin | live flow
> “I’m so cold... and thirsty.” He fell off his motorcycle ten minutes ago.
# hr=134 bp=82/50 rr=28 sat=97 temp=35.9 glu=7.0
* Look | Pale, cold, wet skin. A deep cut in the thigh, his trousers are soaked.
* Feel | The pulse at the wrist is fast and thin as a thread.
* Test | Press a fingernail: the colour needs five seconds to come back.
?
+ There is too little blood left in his vessels
- The muscle of his heart has lost its blood supply
- All his vessels have opened at the same time
: Pressure falls because the pipes are half empty. Heart and vessels fight back, which makes him pale, cold and fast.
!
+ Press hard on the wound, then give blood
- A drug that slows down his racing heart
- Help him walk to get the blood moving
: First stop the leak, then fill the pipes. The fast heart is not the illness. It is what keeps him alive.
% hr=96 bp=112/70 rr=18

== sugar | Mr Okafor, 64 | hormones
@ body:head | focus brain
> His wife calls: “He talks nonsense and his shirt is wet with sweat!” He has diabetes.
# hr=112 bp=138/84 rr=18 sat=98 temp=36.4 glu=2.1
* Look | Trembling, sweating, and he answers strangely.
* Ask | He took his insulin at noon, but he did not eat.
* Test | Blood sugar 2.1. Normal is 4 to 7.
?
+ His brain is running out of glucose
- His brain is bleeding from a torn vessel
- His blood is flooded with glucose
: Neurons live on glucose and cannot store any. The sweating and shaking is adrenaline, trying to raise it.
!
+ Sugar at once, by mouth or vein
- Another dose of insulin to be safe
- A glass of water and a long rest
: A sweet drink, and he is himself again within minutes. If he cannot swallow safely, glucose goes into a vein.
% hr=82 bp=130/80 rr=15 glu=6.2

== heat | Tunde, 19 | whole
@ skinblock:front | live heat=1 | focus sweat_gland arterioles
> He collapsed at the ninth kilometre of a race, at noon, in a thick tracksuit.
# hr=152 bp=94/50 rr=30 sat=96 temp=41.3 glu=5.0
* Look | Hot, red skin. He does not know where he is.
* Ask | He wanted to sweat off some weight, so he kept the tracksuit on.
* Test | Core temperature 41.3 °C.
?
+ He makes heat faster than he can lose it
- An infection has raised his body’s thermostat
- His thyroid gland has stopped working
: Running makes ten times the heat of rest. The tracksuit locks it in, because sweat only cools when it dries.
!
+ Cold water all over him, and moving air
- A tablet against fever, and then wait
- A blanket and a hot sweet drink
: Fever tablets turn down the thermostat, but his thermostat is not the problem. Cooling from outside saves his brain, and every minute counts.
% hr=108 bp=114/66 rr=20 temp=38.4

== sting | Grace, 27 | blood
@ body:home | only heart arteries veins lung_l lung_r airways | ghost skin lung_l lung_r | live flow
> “My throat... is closing.” She was fine ten minutes ago.
# hr=138 bp=74/38 rr=30 sat=89 temp=36.7 glu=6.0
* Look | Swollen lips and red, itching patches all over.
* Listen | A hoarse voice, and whistling when she breathes.
* Ask | A bee stung her on the arm five minutes ago.
?
+ Her own immune system has opened all her vessels
- The poison of the bee has paralysed her heart muscle
- She is breathing too fast because she is afraid
: Mast cells everywhere have released histamine. Vessels leak and widen, airways swell. This is anaphylaxis.
!
+ Adrenaline into the thigh muscle, now
- An allergy tablet, then wait half an hour
- A cold pack on the place of the sting
: Adrenaline does it all at once: it tightens the vessels, opens the airways and drives the heart. Tablets come far too late.
% hr=116 bp=108/64 rr=20 sat=97

== stool | Musa, 8 | gut
@ gut:lower | focus jejunum ileum colon
> His mother says: “It runs out of him like water.” He is awake and very thirsty.
# hr=124 bp=96/60 rr=26 sat=98 temp=36.6 glu=4.4
* Look | Sunken eyes and a dry tongue.
* Feel | A pinch of skin on his belly goes back slowly.
* Ask | Fifteen watery stools since last night.
?
+ He has lost more water and salt than he drank
- His kidneys are making far too much urine
- His stomach is making far too much acid
: The gut lets go of litres of salty water. Less is left in the vessels, so the heart runs faster.
!
+ Water with salt and sugar, as much as he loses
- Plain boiled water only, as much as he can drink
- Nothing to drink until the diarrhoea stops
: Glucose and sodium enter the gut wall together, through one door, and water follows. This simple drink has saved millions of children.
% hr=98 bp=104/66 rr=20

== acid | Ngozi, 16 | hormones
@ gut:stomach | hide colon jejunum ileum rectum appendix | ghost liver | focus pancreas | labels pancreas
> “I’m so tired, and I can’t stop drinking.” She has lost eight kilos this month.
# hr=126 bp=96/58 rr=34 sat=98 temp=36.5 glu=28
* Look | Deep, fast breathing, as if after a sprint, but she lies in bed.
* Smell | Her breath smells of fruit.
* Test | Blood sugar 28, and the blood is acid: pH 7.1.
?
+ Without insulin she burns fat, and that makes acid
- Her lungs are ill and cannot take up oxygen
- She has eaten far too many sweets today
: Cells starve in the middle of plenty. Burning fat makes ketones, which are acids. The deep breathing blows acid off.
!
+ Insulin, with fluid into a vein
- A paper bag, to slow down her breathing
- A diet without sugar, starting next week
: Insulin stops the acid at its source and opens the cells for glucose. The heavy breathing is keeping her alive, so never hold it back.
% hr=102 bp=112/70 rr=22 glu=13

== infarct | Mr Bello, 58 | heart
@ heart:home | focus coronary_arteries | labels coronary_arteries
> “An elephant is sitting on my chest.” It has not let go for forty minutes.
# hr=104 bp=104/70 rr=24 sat=95 temp=36.6 glu=7.6 ecg=st
* Look | Grey, cold sweat, and he holds his left arm.
* Ask | He smokes, and his father died of the same pain.
* Test | The ECG line stays high after each beat.
?
+ A clot blocks an artery of the heart muscle
- One of the heart’s valves has torn off
- Acid from the stomach burns his gullet
: The muscle behind the clot gets no oxygen and starts to die. That is what the raised line shows.
!
+ Aspirin to chew, and open the artery fast
- A glass of milk, then an hour of rest in bed
- A brisk walk to widen the vessels
: Aspirin stops platelets from building the clot any further. A small balloon in the artery, or a drug, opens it again. Time is muscle.
% hr=82 bp=120/76 rr=16 sat=98 ecg=

== panic | Blessing, 20 | lungs
@ body:chest | focus lung_l lung_r
> “I can’t breathe, I’m going to faint!” Her exam starts in five minutes.
# hr=116 bp=126/78 rr=36 sat=100 temp=36.7 glu=5.2
* Look | Frightened eyes, fast breathing, her fingers are cramped.
* Ask | “My lips are numb and my fingers tingle.”
* Test | Carbon dioxide in the blood 22. Normal is 40.
?
+ She has breathed out too much carbon dioxide
- She is badly short of oxygen
- An artery in the middle of her brain is blocked
: Without enough of this acid gas the blood turns alkaline, and nerves fire by themselves: tingling and cramps.
!
+ Breathe slowly with her: four in, six out
- Pure oxygen through a mask
- An injection of adrenaline
: With slow breaths carbon dioxide returns and the tingling goes. Her oxygen was perfect all the time.
% hr=86 bp=116/74 rr=13 sat=99

== fumes | Kemi, 34 | blood
@ vessel:end | live flow | labels rbc
> Her neighbour could hardly wake her. The generator ran all night beside the bedroom window.
# hr=118 bp=118/72 rr=24 sat=99 temp=36.5 glu=5.6
* Look | She is sick and has a headache. The whole family is sleepy.
* Ask | The window was closed because of the noise.
* Test | A quarter of her haemoglobin carries the wrong gas.
?
+ Carbon monoxide sits on her haemoglobin
- Black dust has blocked her airways
- She has simply slept too little
: It holds on over 200 times tighter than oxygen, so the seats are taken. The finger clip cannot tell the two gases apart and says 99%.
!
+ Out into fresh air, then pure oxygen
- Let her sleep it off, and open a window
- Strong coffee and a cold shower
: Only a flood of oxygen pushes the gas off quickly. Never run a generator near a window or indoors.
% hr=88 bp=116/74 rr=15

== sickle | David, 14 | blood
@ vessel:cells | live flow | focus rbc | labels rbc | nodim
> “My back, my legs... it’s breaking me.” It began after football on a cold evening.
# hr=122 bp=116/70 rr=24 sat=93 temp=37.6 glu=5.3
* Look | Pale, with yellow eyes, and curled up with pain.
* Ask | He has had such attacks since he was small. Both parents carry the gene.
* Test | Under the microscope many red cells are bent.
?
+ Stiff, bent red cells block his small vessels
- He tore several muscle fibres during the football game
- He has far too many red cells
: Haemoglobin S sticks together in long rods when it gives its oxygen away. The cell bends into a sickle and gets stuck.
!
+ Strong pain relief, fluid, warmth and oxygen
- Cold packs, and more running tomorrow
- A course of iron tablets
: Water and warmth help the blood to flow again, and oxygen lets the cells unbend. Iron is not what is missing.
% hr=94 bp=114/70 rr=17 sat=97

== block | Mrs Eze, 76 | heart
@ heart:home | $wire | live spark | labels av_node
> “Everything goes black, and then I’m on the floor.” It happened twice today.
# hr=32 bp=88/44 rr=18 sat=96 temp=36.3 glu=6.1 ecg=block
* Look | Pale and tired, but wide awake now.
* Feel | A slow, steady pulse: 32 beats a minute.
* Test | On the ECG, small and big waves have nothing to do with each other.
?
+ The signal no longer passes from atria to ventricles
- Her vessels have become leaky and slowly lose their blood
- Her heart muscle has run out of sugar
: The AV node is the only bridge, and it is broken. The ventricles keep a slow beat of their own.
!
+ A pacemaker that gives the missing signal
- A tablet that slows the heart
- Getting up quickly and more often, for practice
: At 32 beats a minute too little blood reaches the brain. The pacemaker takes over the job of the bridge.
% hr=70 bp=124/70 rr=15 ecg=

== air | Emeka, 24 | lungs
@ lungs:home | focus lung_l_upper lung_l_lower | labels lung_l_upper
> He fell from a roof and broke a rib. With every breath he gets worse.
# hr=140 bp=78/46 rr=38 sat=82 temp=36.4 glu=7.2
* Listen | No sound of breathing on the left side.
* Look | The left chest stands still, and the veins of the neck are swollen.
* Feel | The windpipe is pushed over to the right.
?
+ Air trapped around the lung squeezes it flat
- A piece of food is stuck deep in his windpipe
- His left lung is full of infection
: Each breath pumps more air through the hole. It also presses on the veins, so the heart cannot fill.
!
+ Let the air out with a needle
- Blow more air into him with a pump
- Bandage the chest as tightly as you can
: One needle through the chest wall, a hiss, and lung and heart can fill again. A pump would press even more air into the trap.
% hr=102 bp=114/70 rr=21 sat=96

== faint | Fatima, 18 | vessels
@ body:neck | only brain spinal_cord heart nerves | ghost skin | hide none | live nerve=1
> She was giving blood for the first time, saw the needle, and slid off the chair.
# hr=46 bp=78/40 rr=14 sat=98 temp=36.6 glu=5.1
* Look | Pale and sweaty, but already opening her eyes on the floor.
* Ask | “I got hot, my ears rang, and then nothing.”
* Feel | A slow, soft pulse.
?
+ Her heart slowed, and her vessels opened
- She has lost too much blood from the needle
- The muscle of her heart has lost its blood supply
: The vagus nerve braked the heart. Pressure dropped for a moment, and the brain switched off. It looks bad and is harmless.
!
+ Keep her flat and lift up her legs
- Sit her up at once and give her water
- Shock her heart with electricity
: Lying down, the blood flows back to the heart and the brain by itself. Falling over is the body’s own treatment.
% hr=70 bp=112/70 rr=14

== sepsis | Mrs Danjuma, 70 | blood
@ body:kidneys | $kidneys | focus kidney_l kidney_r arteries
> “Mama does not know what day it is.” She has had a burning bladder for three days.
# hr=128 bp=80/38 rr=28 sat=93 temp=39.6 glu=8.0
* Look | Warm, red skin, although the pressure is low.
* Ask | Last night she shivered so much that the bed shook.
* Test | Three times the normal number of white cells.
?
+ Bacteria in her blood make all the vessels relax
- She is bleeding inside without anyone noticing
- She has been in the sun for too long
: The infection climbed from the bladder to the kidney and into the blood. The pipes are suddenly too wide for the blood in them.
!
+ Antibiotics and fluid into a vein, within the hour
- Paracetamol now, and come back to the clinic tomorrow
- A drug that slows her fast heart
: Fluid fills the widened vessels, and the antibiotic fights the cause. With sepsis every hour of delay costs lives.
% hr=102 bp=106/58 rr=20 sat=96 temp=38.5

== potassium | Mr Ibrahim, 52 | kidney
@ nephron:home | live filter | focus dct collecting_duct | labels collecting_duct
> “My legs feel like jelly.” His kidneys have failed, and he missed dialysis twice.
# hr=46 bp=148/92 rr=20 sat=96 temp=36.5 glu=6.0 ecg=k
* Ask | He has lived on beans, bananas and coconut water this week.
* Test | Potassium 7.6. Normal is 3.5 to 5.
* Look | On the ECG the last wave of each beat is tall and pointed.
?
+ Too much potassium disturbs his heart’s electricity
- A clot blocks an artery of the heart muscle
- His bones have lost too much calcium
: Kidneys throw potassium out. His cannot, so cells can no longer reset after each beat.
!
+ Calcium and insulin now, then dialysis
- Fresh coconut water to give him strength
- A diet without salt, starting tomorrow
: Calcium steadies the heart in minutes, insulin (with glucose) pushes potassium into cells, dialysis takes it out for good. Coconut water is full of potassium.
% hr=74 bp=138/84 rr=16 ecg=

== choke | Daniel, 40 | lungs
@ body:neck | focus airways | labels airways
> At a wedding he suddenly grabs his throat. He cannot speak, and he cannot cough.
# hr=130 bp=152/92 rr=2 sat=84 temp=36.8 glu=6.6
* Look | His lips are turning blue, his eyes are wide open.
* Listen | No sound at all, not even a cough.
* Ask | He was eating meat and laughing.
?
+ A piece of food blocks his windpipe
- A clot blocks an artery of his heart
- His airway muscles have tightened
: No sound means no air is moving. After a few minutes without oxygen the brain is damaged.
!
+ Firm blows on the back, then belly thrusts
- A big glass of water to wash the food down quickly
- Lay him down and wait for help
: Five blows between the shoulder blades, five thrusts, and again. A sudden push from below uses the air still left in his lungs to shoot the food out, like a cork.
% hr=104 bp=132/82 rr=22 sat=97

== stroke | Mrs Cole, 67 | brain
@ brain:home | focus motor_cortex arteries | labels motor_cortex
> In the middle of a sentence her words became a jumble, and the cup fell from her right hand.
# hr=88 bp=178/96 rr=16 sat=97 temp=36.7 glu=6.3
* Look | The right side of her mouth hangs down.
* Feel | Her right arm sinks when she holds both arms up.
* Ask | It began twenty minutes ago.
?
+ Blood no longer reaches a part of her left brain
- The nerves of her right arm have been torn
- Her heart no longer pumps to the right side
: The left half of the brain moves the right side of the body, and in most people it also speaks.
!
+ To hospital at once: a scan, then open the vessel
- An aspirin now, a good sleep, and a doctor tomorrow
- Massage the right arm until it wakes up
: Two million neurons die every minute. Only a scan shows whether it is a clot or a bleed, so no aspirin before it.
% hr=80 bp=162/88 rr=15
