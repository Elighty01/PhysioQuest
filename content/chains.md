# Chains of cause and effect for the game "What Happens Next?"
# == id | title | module      @ what the 3D view shows      > how it starts      + the next link      - wrong cards      : why      = the end
$wire = hide mitral_valve tricuspid_valve papillary_muscles aortic_valve pulmonary_valve | ghost left_ventricle right_ventricle left_atrium right_atrium aorta pulmonary_artery pulmonary_veins svc ivc septum | live beat=40 spark
$nerves = only brain spinal_cord nerves | hide none | ghost skin | live nerve=1
$thigh = only spinal_cord nerves muscles leg_bones pelvis | hide none | ghost skin | side l | piece muscles:rectus femoris+vastus lateralis+vastus medialis
$kidneys = hide liver stomach small_intestine large_intestine spleen pancreas gallbladder bile_duct muscles nerves
$stomach = hide colon jejunum ileum rectum appendix | ghost liver

== knee | The knee jerk | brain
@ body:knee | $thigh
> A doctor taps the tendon just below your kneecap.
+ The thigh muscle is stretched for an instant
- The knee joint slips forward out of its place
- The brain decides that the leg should kick
: The tendon ties the thigh muscle to the shin bone. A tap on it tugs the muscle.
+ Stretch sensors inside the muscle fire
- Pain sensors in the skin of the knee fire
- The muscle fibres leak calcium into the blood
: Muscle spindles measure length. A sudden stretch makes them fire at once.
@ body:home | $nerves | focus spinal_cord
+ The signal runs up a nerve into the spinal cord
- The signal runs up to the brain and waits there
- The signal runs down to the foot and stops
: The cable enters through the back of the cord. The brain only hears about it afterwards.
+ It jumps straight to the nerve of the same muscle
- It is stored in the cord as a memory
- It crosses over and moves the other leg instead
: There is one single synapse on the way. That makes this one of your fastest reflexes.
@ body:knee | $thigh
+ The thigh muscle contracts and the foot kicks
- The thigh muscle goes limp and the knee bends
- The calf muscle contracts and the toes point
: A muscle that is stretched pulls back. The muscle behind the thigh is told to relax, so it is not in the way.
= The whole trip takes a few hundredths of a second. A missing kick tells the doctor that a link is broken.

== sweet | A glass of sweet tea | hormones
@ gut:upper | live bolus | focus oesophagus
> You drink a big glass of very sweet tea.
@ gut:lower | focus jejunum duodenum | labels jejunum
+ Sugar enters the blood through the small intestine
- The stomach stores the sugar until you need it
- The large intestine takes up most of the sugar
: The small intestine has a huge surface and special carriers for glucose. Blood sugar starts to climb.
@ gut:stomach | $stomach | focus pancreas | labels pancreas
+ Beta cells in the pancreas release insulin
- Alpha cells in the pancreas release glucagon
- The adrenal glands release adrenaline
: Beta cells taste the glucose in the blood. The more there is, the more insulin they let out.
+ Muscle and fat cells open their doors to glucose
- Muscle and fat cells lock their doors to save sugar
- Red blood cells swallow the sugar and carry it off
: Insulin moves glucose carriers to the surface of these cells, so sugar can leave the blood.
@ gut:liver | focus liver | labels liver
+ The liver packs the rest away as glycogen
- The liver pours out even more sugar
- The liver turns the sugar into urea
: Glycogen is sugar in storage, about 100 grams of it, ready for the night.
@ gut:stomach | $stomach | focus pancreas | labels pancreas
+ Blood sugar falls, and so does the insulin
- Insulin keeps rising until no sugar is left
- Blood sugar stays high until you do some sport
: The signal switches itself off when its job is done. That is negative feedback.
= In type 1 diabetes the beta cells are gone, and the chain breaks at its second link.

== stand | Up from bed | vessels
@ body:home | only heart arteries veins | ghost skin | live flow beat=62
> The alarm rings and you jump out of bed.
@ body:home | only heart veins | ghost skin | live flow beat=62 | focus veins
+ Blood sinks into the veins of your legs
- Blood rushes up into your head
- Blood stops flowing for a few seconds
: Veins are soft. As soon as you stand, gravity fills those in your legs with half a litre of blood or more.
@ body:chest | only heart arteries veins | ghost skin | live flow beat=62 | focus heart
+ Less blood reaches the heart, and pressure falls
- The heart overfills, and pressure shoots up
- The lungs fill with blood, and you cough
: The heart can only pump out what comes back to it.
@ body:neck | only arteries veins brain airways heart spinal_cord | ghost skin | piece arteries:common carotid artery+arch of aorta
+ Stretch sensors in the neck arteries fire less
- Stretch sensors in the neck arteries fire more
- Pain sensors in the feet report the change
: These sensors fire when the artery wall is stretched. Less pressure means less stretch and fewer signals.
@ body:neck | only brain spinal_cord heart nerves | ghost skin | hide none | live nerve=1
+ The brainstem calls on the sympathetic nerves
- The brainstem slows everything down to rest
- The brainstem asks the muscles for more oxygen
: Fewer signals from the neck mean trouble. The brainstem steps on the gas and eases off the brake, the vagus nerve.
@ body:home | only heart arteries veins brain | ghost skin | live flow beat=96
+ The heart speeds up and the vessels tighten
- The heart slows and the vessels open wide
- The heart rests while the lungs push the blood
: More beats and narrower pipes bring the pressure back within a few seconds.
= If you are dehydrated, or take some blood pressure pills, this chain is too slow. Then the room goes grey for a moment.

== breath | Holding your breath | lungs
@ lungs:home | live breathe=0 | labels trachea lung_l_upper
> You take a deep breath and hold it as long as you can.
@ lungs:home | live breathe=0 | focus pulmonary_artery | labels pulmonary_artery
+ Carbon dioxide piles up in your blood
- Oxygen piles up in your blood
- Your cells stop working until you breathe
: Your cells go on burning fuel. The waste gas has no way out.
+ The blood turns a little more acid
- The blood turns a little less acid
- The blood runs out of carbon dioxide
: Carbon dioxide and water make carbonic acid.
@ brain:medial | half r | focus medulla pons | labels medulla
+ Sensors in the brainstem notice the acid
- Sensors in the lungs count the missing breaths
- The heart notices first and stops beating
: The medulla tastes the fluid around it all the time. It cares more about carbon dioxide than about oxygen.
+ The urge to breathe grows until you must give in
- You grow calm and forget about breathing
- The breathing centre switches itself off
: It is carbon dioxide that makes you gasp, not the lack of oxygen.
@ lungs:home | live breathe=20 depth=1.8 | focus diaphragm | labels diaphragm
+ The diaphragm pulls down and air streams in
- The lungs squeeze themselves open with their own muscle
- The ribs drop and push air into the lungs
: Lungs have no muscle to open themselves. The chest grows, and air follows.
= Never breathe hard before a dive. It removes carbon dioxide, and with it the warning. Swimmers have fainted and drowned that way.

== gap | Across the gap | nerve
@ synapse:home | live release=0 | labels terminal vesicles receptors
> An impulse arrives at the end of a nerve.
@ synapse:home | live release=0 | focus calcium_channels | labels calcium_channels
+ Calcium channels in the ending open
- The ending bursts and spills everything
- The impulse leaps over the gap as a spark
: The change in voltage opens them. Outside there is ten thousand times more calcium than inside.
@ synapse:home | live release=1 | focus vesicles active_zone | labels vesicles
+ Calcium flows in and pushes vesicles to the membrane
- Calcium flows out and empties the vesicles
- Calcium blocks the vesicles from moving
: Calcium is the trigger. Without it no message leaves, however strong the impulse.
@ synapse:cleft | live release=1 | labels cleft
+ Transmitter spills out and drifts across the gap
- Transmitter is pumped through a tube to the next cell
- Transmitter is sent on its way with the blood
: The gap is so narrow that drifting takes less than a thousandth of a second.
@ synapse:cleft | live release=1 | focus receptors | labels receptors
+ It fits into receptors, and channels open there
- It enters the next cell and joins its genes
- It melts a hole into the next membrane
: Receptor and transmitter fit like lock and key.
@ synapse:home | live release=0.4 | focus postsynaptic glia | labels postsynaptic glia
+ The voltage changes, and the transmitter is cleared away
- The transmitter stays, so the message never ends
- The next cell always fires, however small the dose
: It is taken back up, broken down or mopped up by glia. Otherwise the next message could not be heard.
= Many medicines for mood, epilepsy and strong pain act on one of these links.

== pull | From order to pull | muscle
@ muscle:end | live twitch=1 | labels nerve
> A nerve gives a muscle fibre the order to pull.
@ muscle:tunnels | zoom 2.4 | ghost reticulum | focus t_tubules | labels t_tubules
+ The impulse dives into the fibre through T-tubules
- The impulse stays on the surface and fades out
- The impulse runs back up the same nerve
: The tubules are tunnels that carry the message to the very middle of the fibre.
@ muscle:tunnels | zoom 2.6 | focus reticulum | labels reticulum
+ The store inside the cell lets out its calcium
- The store inside the cell sucks up calcium
- Calcium is called in from the bones
: The store is called sarcoplasmic reticulum. It lies right beside the tubules.
@ sarcomere:near | live slide=0.1 | focus thin_filament | labels thin_filament
+ Calcium uncovers the binding sites on actin
- Calcium glues the filaments together for good
- Calcium breaks the myosin heads off
: It binds to troponin, which pulls tropomyosin out of the way.
@ sarcomere:near | live slide=1 | focus thick_filament | labels thick_filament
+ Myosin heads grab actin and pull it along
- The filaments themselves become shorter
- Actin pushes the myosin filaments apart
: Filaments slide past each other. Neither changes its length.
@ sarcomere:home | live slide=0 | focus reticulum | labels reticulum
+ Calcium is pumped back, and the muscle lets go
- The muscle pushes itself out to full length
- A second impulse has to order it to relax
: A muscle can only pull. Letting go also costs energy, because the pumps burn ATP.
= After death there is no ATP, so the heads cannot let go. That is why the body becomes stiff.

== beat | One heartbeat | heart
@ heart:home | $wire | labels sa_node
> The sinoatrial node fires.
@ heart-open:home | live beat=40 flow | focus left_atrium right_atrium | labels left_atrium right_atrium
+ Both atria contract and top up the ventricles
- Both ventricles contract and empty at once
- The valves to the great arteries fly open
: The signal spreads over the atria first. Most of the filling has already happened by itself.
@ heart:home | $wire | labels av_node
+ The AV node holds the signal back for a moment
- The signal crosses into the ventricles everywhere
- The signal dies, and the node must fire again
: A tenth of a second is enough for the ventricles to finish filling.
@ heart:home | $wire | labels bundle purkinje
+ Fast fibres carry it to the tip of the heart
- Blood carries the signal into the ventricles
- The signal turns round and goes back up
: The bundle of His is the only bridge. Purkinje fibres spread it so fast that all the muscle pulls together.
@ heart-open:left | live beat=40 flow | focus mitral_valve tricuspid_valve | labels mitral_valve tricuspid_valve
+ The ventricles squeeze, and the valves behind them shut: lub
- The ventricles relax, and the valves behind them shut: lub
- The ventricles squeeze, and the exit valves shut: lub
: Pressure pushes the mitral and tricuspid valves closed. The cords stop them from turning inside out.
@ heart:home | live beat=40 | focus aorta pulmonary_artery | labels aorta pulmonary_artery
+ Pressure climbs until the exit valves open
- The aorta contracts and sucks the blood out
- The mitral valve opens and lets blood back
: Blood only leaves when the ventricle pushes harder than the artery does.
= All this happens in less than a second, about 100,000 times a day.

== cut | A cut finger | blood
@ vessel:home | live flow
> You cut your finger, and a small vessel tears.
@ vessel:home | live flow radius=0.6 | focus media | labels media
+ The torn vessel tightens
- The torn vessel opens wider
- The heart stops for a moment
: Muscle in the wall contracts within seconds. A narrower pipe leaks less.
@ vessel:end | live flow clot=0.2 | nodim
+ Platelets stick to the torn wall
- Red cells stick to one another
- White cells swallow the broken wall
: Collagen from under the lining is suddenly bare. Platelets have hooks for it.
@ vessel:end | live flow clot=0.45 | nodim
+ They call more platelets, and a soft plug forms
- They dissolve the wall to make more room
- They swim off to warn the brain
: Each platelet that sticks releases signals that wake the next ones.
@ vessel:end | live flow clot=0.72 | nodim
+ Thrombin turns fibrinogen into sticky threads
- Haemoglobin unrolls into sticky threads
- Calcium hardens into tiny splinters of bone
: A chain of clotting factors ends with thrombin, and thrombin makes fibrin.
@ vessel:end | live flow clot=1 | nodim
+ The net traps red cells and pulls tight
- The net grows until every vessel is blocked
- The net carries the plug away to the lungs
: Now the clot is firm. Healthy lining next to the wound stops it from growing on.
= In haemophilia the fourth link is weak. The plug forms, but the net does not, and the bleeding starts again.

== thirst | A hot afternoon | kidney
@ nephron:home | live filter | labels collecting_duct
> You work in the sun all afternoon, sweat a lot and drink nothing.
+ Your blood becomes saltier than before
- Your blood becomes thinner than before
- Your blood loses all its salt
: Sweat is mostly water, with only a little salt. What stays behind is more concentrated.
@ brain:medial | half r | focus hypothalamus | labels hypothalamus
+ Sensor cells in the hypothalamus shrink
- Sensor cells in the stomach swell
- The bladder tells the brain that it is empty
: Salty blood draws water out of these cells. That is the signal, and it reacts to a change of one percent.
@ brain:medial | half r | focus pituitary hypothalamus | labels pituitary
+ You get thirsty, and the pituitary releases ADH
- You get thirsty, and the pituitary stops ADH
- You get sleepy, and the pancreas releases insulin
: Thirst brings new water in. ADH, the antidiuretic hormone, guards what you still have.
@ nephron:home | live filter adh=1 | focus collecting_duct | labels collecting_duct
+ Water channels open in the collecting ducts
- The filters of the kidney close completely
- The bladder shrinks to half its size
: ADH moves aquaporins into the wall of the duct, like opening taps.
@ nephron:home | live filter adh=1 | focus collecting_duct capillaries | labels capillaries collecting_duct
+ Water returns to the blood, and urine turns dark
- Water runs into the urine, which turns clear
- Salt returns to the blood, but water stays behind
: The salty depth of the kidney pulls water out through the open channels.
= Dark urine is the end of this chain, and your reminder to drink.

== cold | Icy rain | whole
@ skinblock:home | live heat=0 | labels nerve_endings arterioles
> You get caught in cold rain without a jacket.
@ skinblock:front | live heat=0 | focus nerve_endings | labels nerve_endings
+ Cold sensors in the skin warn the brain
- Cold blood in the bones warns the brain
- The lungs feel the cold and warn the brain
: The hypothalamus gets the news before your core has cooled at all.
@ skinblock:front | live heat=-1 | focus arterioles | labels arterioles
+ The small arteries of the skin tighten
- The small arteries of the skin open wide
- The sweat glands start to work
: Sympathetic nerves close the taps to the skin.
+ Skin turns pale and gives away less heat
- Skin turns red and gives away less heat
- Skin becomes thicker within minutes
: Warm blood stays deep in the body. The skin becomes a cool coat.
@ body:torso | show arm_bones ribs muscles | only muscles arm_bones ribs spine skull pelvis | ghost none | focus muscles
+ If that is not enough, muscles begin to shiver
- If that is not enough, muscles go completely limp
- If that is not enough, the heart begins to rest
: Shivering is work that moves nothing. All its energy becomes heat.
@ body:chest | live beat=92 breathe=18 flow | focus heart
+ Burning fuel warms the blood, and the core stays at 37
- Burning fuel cools the blood, and the core falls to 30
- The skin warms the blood, and the core rises to 40
: Shivering can make up to five times the heat of rest, for as long as the fuel lasts.
= Alcohol opens the vessels of the skin. It feels warm, but the heat is leaving the body.

== fat | A plate of fried plantain | gut
@ gut:upper | live bolus | focus oesophagus | labels oesophagus
> You eat a plate of fried plantain, full of oil.
@ gut:stomach | $stomach | focus stomach duodenum | labels stomach duodenum
+ The stomach lets it through, a little at a time
- The stomach takes up the fat by itself
- The stomach burns the fat with its acid
: The churned meal is squirted into the duodenum in small portions. Fat slows this down, so you feel full for longer.
@ gut:stomach | $stomach | focus duodenum | labels duodenum
+ The duodenum tastes fat and releases CCK
- The duodenum tastes fat and releases insulin
- The duodenum tastes nothing and lets it pass
: CCK is a hormone. It travels in the blood to organs next door.
@ gut:liver | live bile | ghost liver | hide stomach colon jejunum ileum oesophagus | focus gallbladder bile_duct pancreas | labels gallbladder bile_duct
+ The gallbladder squeezes out bile, the pancreas sends enzymes
- The gallbladder relaxes and fills, the pancreas rests
- The spleen squeezes out bile, the kidneys send enzymes
: One hormone, two orders. That is why gallstones hurt after a fatty meal.
+ Bile makes droplets, and lipase cuts them up
- Bile cuts the fat, and lipase makes droplets
- Bile and lipase turn the fat into sugar
: Bile works like washing-up liquid. It cuts nothing, but tiny droplets give the enzyme more surface.
@ villus:cut | live absorb | focus lacteal | labels lacteal
+ The pieces enter the villi and leave by the lymph
- The pieces enter the villi and leave by the urine
- The pieces stay in the gut and leave with the stool
: Fat is packed into particles that are too big for blood capillaries. The lymph takes them.
= Someone without a gallbladder can still digest fat. The bile then drips in all day instead of in one push.

== light | Light in the eye | senses
@ eye:home | live light | labels cornea lens
> Light from this screen falls into your eye.
@ eye:home | live light | focus cornea lens | labels cornea lens
+ Cornea and lens bend it to a point
- The iris turns it into electricity
- The white of the eye soaks it up
: The cornea does two thirds of the bending. The lens does the fine focus.
@ eye:home | live light | focus retina macula | labels retina macula
+ It hits pigment in the rods and cones
- It warms the jelly inside the eye
- It is thrown back out through the pupil
: One particle of light changes the shape of one pigment molecule.
+ Rods and cones go quiet and send less transmitter
- Rods and cones fire off a storm of impulses
- Rods and cones send the light on to the brain
: This surprises everyone. In the dark they talk all the time, and light makes them stop.
@ eye:home | zoom 1.3 | focus optic_nerve optic_disc | labels optic_nerve
+ Other retina cells turn this into impulses in the optic nerve
- The picture itself slides down the optic nerve
- The lens sends impulses down the optic nerve
: The retina already compares neighbours. It reports edges and changes, not dots.
@ brain:medial | half r | focus optic_pathway occipital_lobe | labels occipital_lobe
+ The back of the brain builds what you see
- The eye itself decides what you see
- The front of the brain receives the picture first
: The visual cortex lies at the very back of the head. That is why a blow there makes you see stars.
= You see with your brain. The eye only collects the clues.

== clap | Someone claps | senses
@ ear:home | live sound pitch=0.5 | labels ear_canal eardrum
> Somebody claps their hands behind you.
@ ear:home | live sound pitch=0.5 | focus eardrum ear_canal | labels eardrum
+ Waves in the air shake the eardrum
- Waves in the air shake the auditory nerve
- Waves in the air fill the ear with fluid
: The canal leads the wave to a thin skin that moves less than the width of an atom for the faintest sounds.
@ ear:middle | live sound pitch=0.5 | focus malleus incus stapes | labels malleus incus stapes
+ Three tiny bones pass the shaking on
- Three tiny muscles pass the shaking on
- The jaw bone passes the shaking on
: Hammer, anvil and stirrup collect the force on a much smaller window, which makes it over twenty times stronger.
@ ear:inner | live sound pitch=0.5 | focus cochlea | labels cochlea
+ The fluid in the cochlea ripples
- The fluid in the cochlea freezes
- The air in the cochlea begins to ring
: High notes ripple near the entrance, deep notes near the tip.
@ ear:inner | live sound pitch=0.5 | focus hair_cells | labels hair_cells
+ Hair cells bend, and their channels open
- Hair cells break off and drift away
- Hair cells grow longer and touch the brain
: Bending pulls tiny threads that open the gates. Loud noise breaks them, and they never grow back.
@ ear:inner | live sound pitch=0.5 | focus auditory_nerve cochlea | labels auditory_nerve
+ The auditory nerve fires towards the brain
- The auditory nerve carries the sound itself
- The blood carries the message to the brain
: From here on there is no sound any more, only impulses.
= From air to electricity in a few thousandths of a second, with four kinds of machine in between.

== dog | A dog jumps out | brain
@ brain:home | only hippocampus amygdala thalamus hypothalamus | ghost frontal_lobe parietal_lobe temporal_lobe occipital_lobe motor_cortex sensory_cortex | labels amygdala
> A big dog jumps out at you, barking.
+ The amygdala sounds the alarm before you can think
- The cerebellum decides whether the dog is friendly
- The stomach sounds the alarm before you can think
: The amygdala gets a rough, early copy of what you see and hear.
@ body:kidneys | $kidneys | focus adrenals | labels adrenals
+ Nerves wake the adrenal glands: adrenaline
- Nerves wake the thyroid gland: thyroxine
- Nerves wake the pancreas: insulin
: Sympathetic nerves run straight to the core of the adrenals. Adrenaline is in the blood within seconds.
@ body:chest | live beat=150 breathe=28 flow | focus heart airways | labels heart
+ The heart pounds and the airways widen
- The heart slows and the airways narrow
- The heart pounds and the airways narrow
: More blood, more air. Asthma sprays copy this last effect.
@ body:belly | live beat=150 | focus liver | labels liver
+ The liver lets out sugar for the muscles
- The liver takes up sugar from the muscles
- The liver makes bile for the muscles
: Running or fighting needs fuel now. Glycogen is broken down in a hurry.
@ body:belly | live beat=140 | focus stomach small_intestine | labels stomach
+ Digestion has to wait: blood leaves the gut
- Digestion speeds up: blood fills the gut
- Digestion goes on as if nothing had happened
: That is the hollow feeling in your belly, and the dry mouth.
= When the danger is over, the vagus nerve takes the lead again: rest and digest.

== egg | The ripening egg | life
@ repro:home | live endo=0.15 follicle=0.3 | labels ovary_l follicles
> A new cycle begins, and a follicle ripens in the ovary.
@ repro:home | live endo=0.55 follicle=0.8 | focus ovary_l follicles endometrium | labels ovary_l endometrium
+ It makes more and more oestrogen
- It makes less and less oestrogen
- It makes testosterone for the womb
: Cells around the egg make it. The lining of the womb thickens in answer.
@ pituitary:home | live orders=front | focus anterior_pituitary | labels anterior_pituitary
+ High oestrogen sets off a surge of LH
- High oestrogen switches the pituitary off for good
- High oestrogen makes the pancreas release LH
: Usually oestrogen holds the pituitary back. High for two days, it does the opposite: positive feedback.
@ repro:ovary | live endo=0.7 follicle=1 egg=1 | focus ovary_l tube_l fimbriae follicles | labels fimbriae
+ The follicle bursts and sets the egg free
- The follicle shrinks and keeps the egg
- The womb bursts and sets the egg free
: This is ovulation, about 36 hours after the surge begins. The fringes of the tube sweep the egg in.
@ repro:home | live endo=1 follicle=0.5 | focus endometrium ovary_l | labels endometrium
+ What is left of it makes progesterone
- What is left of it makes a second egg
- What is left of it makes insulin
: The yellow body, or corpus luteum, keeps the lining soft and ready for two weeks.
@ repro:home | live endo=0.15 follicle=0.2 | focus endometrium cervix | labels endometrium
+ No pregnancy: progesterone falls, the lining is shed
- No pregnancy: progesterone rises, the lining is shed
- No pregnancy: the egg is stored for the next month
: That is the period, and at the same time the start of the next cycle.
= The pill keeps the hormones level. No surge, no egg.

== high | Up in the mountains | whole
@ body:chest | live beat=72 breathe=14 | focus lung_l lung_r | labels lung_l
> You fly from the coast to a city at 3,600 metres.
+ Each breath brings in less oxygen
- Each breath brings in more oxygen
- Each breath brings in no oxygen at all
: The air still has 21% oxygen, but it is thinner. About a third less gets in with each breath.
@ body:neck | only arteries veins brain airways heart spinal_cord | ghost skin | piece arteries:common carotid artery+internal carotid artery
+ Oxygen sensors in the neck make you breathe more
- Oxygen sensors in the toes make you breathe more
- Oxygen sensors in the neck make you breathe less
: The carotid bodies wake up when oxygen in the blood runs low.
@ body:chest | live beat=96 breathe=26 depth=1.6 | focus lung_l lung_r | labels lung_l
+ You blow off carbon dioxide: less acid in the blood
- You blow off carbon dioxide: more acid in the blood
- You collect carbon dioxide: less acid in the blood
: Less acid holds the breathing back again, and that is why sleep is poor in the first nights.
@ body:kidneys | $kidneys | focus kidney_l kidney_r | labels kidney_l
+ The kidneys sense it too and release EPO
- The kidneys sense it too and stop making urine
- The liver senses it and releases insulin
: Erythropoietin, EPO, is the order for new red cells.
@ body:belly | focus pelvis | nodim | labels pelvis
+ The bone marrow makes more red cells
- The spleen breaks down more red cells
- The heart makes more red cells
: It takes days to begin and weeks to matter. Athletes train high for this reason.
= Go up slowly. This chain needs time, and a headache is the first sign that you are ahead of it.

== order | Made to order | cells
@ cell:home | focus nucleus | labels nucleus
> A cell in the pancreas gets the order: make insulin.
@ cell:home | focus nucleus nucleolus | labels nucleus
+ The gene is copied into messenger RNA
- The gene itself leaves the nucleus
- The gene is cut out and used up
: The plan stays safe in the nucleus. Only copies go out.
@ cell:home | focus ribosomes rough_er | labels ribosomes rough_er
+ The copy leaves through a pore and meets a ribosome
- The copy leaves through a pore and meets a mitochondrion
- The copy stays inside and becomes the protein
: Ribosomes read the message, three letters at a time.
@ cell:home | focus rough_er | labels rough_er
+ The ribosome strings amino acids into a chain
- The ribosome strings sugars into a chain
- The ribosome cuts proteins into amino acids
: Each three letters stand for one amino acid.
@ cell:home | focus golgi rough_er | labels golgi
+ The chain is folded and shipped to the Golgi
- The chain is folded and shipped to the nucleus
- The chain is burnt for energy in the Golgi
: The rough endoplasmic reticulum folds it, the Golgi finishes it and writes the address.
@ cell:home | live secrete | focus vesicles membrane | labels vesicles membrane
+ A vesicle fuses with the membrane and lets it out
- A vesicle bursts inside the cell and lets it out
- The protein squeezes through the bare membrane
: The bubble becomes part of the membrane, and its load is outside.
= Every hormone, enzyme and antibody made of protein leaves its cell this way.

== renin | Rescue for the pressure | kidney
@ nephron:glom | live filter | focus afferent glomerulus | labels afferent glomerulus
> You have lost blood, and less pressure reaches the kidney.
@ nephron:glom | live filter | focus renin_cells afferent macula_densa | labels macula_densa
+ Cells beside the filter release renin
- Cells beside the filter release insulin
- Cells beside the filter release bile
: They sit in the wall of the incoming vessel and feel that it is less stretched.
@ body:belly | focus liver | labels liver
+ Renin turns a protein from the liver into angiotensin I
- Renin turns sugar from the liver into angiotensin I
- Renin travels to the liver and is thrown away
: The liver keeps the raw material, angiotensinogen, in the blood at all times.
@ body:chest | focus lung_l lung_r | labels lung_l
+ An enzyme in the lungs makes angiotensin II
- An enzyme in the stomach makes angiotensin II
- The lungs breathe the angiotensin out
: The enzyme is called ACE. ACE inhibitors, a common pressure pill, block exactly this link.
@ body:kidneys | $kidneys | focus adrenals arteries | labels adrenals
+ It tightens vessels and calls for aldosterone
- It opens vessels and calls for insulin
- It tightens vessels and stops aldosterone
: Two answers at once: narrower pipes now, and a hormone from the adrenal glands for the hours to come.
@ body:kidneys | $kidneys | focus kidney_l kidney_r | labels kidney_l
+ The kidneys keep sodium, and water follows
- The kidneys lose sodium, and water follows
- The kidneys keep sodium, and lose the water
: Water always goes after salt. The blood volume rises, and so does the pressure.
= A slow chain, but a strong one. It works for hours and days, long after the fast nerves have done their part.

== jab | After the jab | blood
@ art macrophage
> You get a vaccine against measles.
+ Guard cells swallow the harmless germ
- Red cells swallow the harmless germ
- The germ makes you ill with measles
: The vaccine holds a weakened germ, or just a piece of one. Dendritic cells and macrophages take it in.
@ art tcell
+ They show a piece of it to T cells
- They hide it from all other cells
- They carry it out with the urine
: This happens in the nearest lymph node, which may swell a little.
@ art bcell
+ Helper T cells wake the matching B cells
- Helper T cells eat the matching B cells
- Helper T cells turn into B cells
: Among millions of B cells only a few fit this germ. Those few are told to multiply.
+ They multiply and pour out antibodies
- They multiply and pour out adrenaline
- They stop dividing and wait for the germ
: That takes one to two weeks. Some of them do not fight at all, but stay as memory cells.
+ If the real germ comes, memory cells answer in days
- If the real germ comes, everything starts from zero
- If the real germ comes, only a drug can stop it
: The second answer is faster and many times stronger. Usually you never notice the attack.
= You had the drill without the fire.

== birth | The way out | life
@ repro:home | live endo=1 | focus cervix uterus | labels cervix uterus
> A baby’s head presses on the neck of the womb.
@ repro:home | live endo=1 | focus cervix | labels cervix
+ Stretch sensors send signals to the brain
- Stretch sensors send signals to the baby
- The womb goes soft and stops working
: The cervix is full of nerve endings that notice the pressure.
@ pituitary:home | live orders=back | ghost stalk posterior_pituitary | focus posterior_pituitary | labels posterior_pituitary
+ The pituitary releases oxytocin
- The pituitary releases insulin
- The thyroid releases oxytocin
: Oxytocin is made in the hypothalamus and let go at the back of the pituitary.
@ repro:home | live endo=1 | focus uterus | labels uterus
+ The womb squeezes harder
- The womb lets go and rests
- The bladder squeezes harder
: Oxytocin makes the muscle of the womb contract. Doctors use it as a drip when labour is too weak.
+ The head presses harder, so more oxytocin comes
- The head presses harder, so oxytocin stops
- The head moves back, so more oxytocin comes
: Each round makes the next one stronger. This is positive feedback, and it is rare in the body.
@ repro:home | live endo=0.6 | focus uterus cervix | labels uterus
+ The baby is born, and the stretch is gone
- The baby is born, and the squeezing never stops
- The baby turns round, and it all starts again
: Without the stretch the loop ends by itself. A last wave also closes the vessels that fed the placenta.
= Most loops in the body calm things down. This one builds up on purpose, until the job is done.
