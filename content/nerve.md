# nerve
- Name the parts of a neuron and what each does
- Explain where the resting potential comes from
- Describe each phase of the action potential
- Follow a message across a synapse, and say where drugs can interrupt it

== neuron | Meet the neuron | 7 | neuron
> The longest cells in your body run from your lower back to your big toe. They are thinner than a hair.
@ home | labels soma axon myelin terminals | live spark=0.4
## A cell built to listen and speak
A [[neuron]] has a listening end and a speaking end. The **dendrites** and cell body gather messages from thousands of other cells. The **axon** carries the answer away, sometimes for a metre. The **terminals** pass it on.
@ soma | focus soma inputs spines nucleus nissl golgi mitochondria cytoskeleton | labels hillock inputs nucleus | live spark=0.4
## The decision point
Messages arrive as small voltage changes. Some push the cell towards firing, some hold it back. They add up at the [[axon hillock]], where the axon begins. If the sum reaches threshold, the neuron fires. If not, nothing leaves.
@ axon | focus myelin | labels node myelin | live spark=0.5
## Insulation makes it fast
[[Myelin]] is membrane wrapped round and round the axon like tape. Between the wraps are bare gaps, the [[nodes of Ranvier]], where sodium channels are packed together. The impulse races under the insulation and is renewed only at the nodes. It seems to leap from gap to gap, which is called [[saltatory conduction]].
~ Two ways to pass a bucket along a street
In the slow way, a hundred people stand side by side and pass a bucket hand to hand. In the fast way, ten people stand far apart, and each throws the bucket to the next.
- Side by side = A bare axon
- Standing far apart = Nodes of Ranvier
- The throw = Current spreading under myelin
- Catching and throwing again = Sodium channels at a node
! Nothing actually travels down the axon from end to end. Each node makes a fresh impulse. It is closer to a row of falling dominoes than to a thrown bucket.
? Two axons have the same thickness. One is myelinated. What does myelin change?
= It speeds conduction and saves energy
- It makes the impulse bigger
- It lets the impulse run in both directions
- It adds more sodium channels under the wraps
: Fewer places need to be recharged, so conduction is faster and the pumps have less work.
@ synapse:home | live release=0.4 | focus glia | labels glia terminal
## The support crew
Neurons are helped by [[glia]]. **Schwann cells** make myelin in the limbs, **oligodendrocytes** in the brain. **Astrocytes** feed neurons and mop up spilled potassium and transmitter. **Microglia** are the brain’s immune guards.
* Nerve speeds
- Large myelinated fibre (muscle): up to 120 m/s
- Thin myelinated fibre (sharp pain): 5–30 m/s
- Bare fibre (dull ache, warmth): 0.5–2 m/s
- Neurons in the brain: about 86 billion
+ Stubbing your toe, twice
You feel a sharp sting at once and a throbbing ache a second later. The sting came on thin myelinated fibres. The ache came on bare fibres, about ten times slower, from the same toe.
x “Myelin conducts the impulse”
Myelin is an insulator. The axon conducts. Myelin stops charge leaking away.
^ When the insulation is lost
In multiple sclerosis the immune system strips myelin in the brain and spinal cord. The current leaks before it reaches the next node, so signals slow down or fail. Warmth makes it worse, which is why a hot bath can blur vision for a while. In Guillain–Barré syndrome the same happens in the nerves of the limbs, but it usually repairs.
?num A signal runs 1 metre from foot to spine at 50 m/s. How many milliseconds does it take? | 20 | 0.5 | ms
: Time = distance ÷ speed = 1 ÷ 50 = 0.02 s, or 20 ms.
?tap myelin | Tap the insulation that speeds up the impulse.
: Each white segment is one Schwann cell wrapped around the axon up to a hundred times.
% recap
- Dendrites gather, the hillock decides, the axon carries, the terminals pass on.
- Myelin insulates; impulses are renewed only at the nodes.
- Thick and myelinated is fast; thin and bare is slow.

== rest | The charged fence | 9 | membrane
> Every living cell is a tiny battery. A nerve cell sits at about −70 millivolts, waiting.
@ home | live ions pump leak | labels sodium potassium k_channel pump
## Two crowds, one fence
Outside the cell there is a crowd of sodium. Inside there is a crowd of potassium. The membrane between them is the fence. The [[resting membrane potential]] is the voltage across that fence when the cell is quiet: about 70 millivolts, **negative inside**.
@ k | focus k_channel | live ions leak | labels k_channel
## Potassium slips out
At rest the membrane has many open potassium channels and very few open sodium channels. Potassium is crowded inside, so it leaks out. Each potassium that leaves takes one positive charge with it, and the inside becomes a little more negative.
That negativity pulls potassium back. Soon the pull inwards balances the push outwards. For potassium alone this balance is at about **−90 mV**, its [[equilibrium potential]].
~ A hall party with one door open
The hall is packed, so people slip out of the only open door. But their friends inside keep calling them back. At some point as many come back as leave.
- The packed hall = Potassium inside the cell
- The open door = Leak channels
- People slipping out = Diffusion down the gradient
- Friends calling them back = The negative charge inside
! Very few ions need to move, about one in a hundred thousand, to build the full voltage. The hall stays packed.
@ na | focus na_channel | labels na_channel | live ions pump leak
## Why not −90?
A trickle of sodium leaks in, because it is pulled by both its crowd outside and the negative inside. It drags the voltage up from −90 to about −70 mV. If sodium channels ever opened wide, the voltage would rush towards sodium’s own balance point, about **+60 mV**. Remember that number. It is the secret of the next lesson.
@ pump | focus pump | live ions pump | labels pump
## The pump keeps the fence charged
Left alone, the leaks would run the battery flat over hours. The sodium–potassium pump puts things back: 3 sodium out, 2 potassium in. It also adds a few millivolts directly, because it moves one more positive charge out than in.
? If you suddenly raise potassium outside the cell, what happens to the resting potential?
= It becomes less negative
- It becomes more negative
- It does not change
- It reverses to +60 mV
: With less of a difference between inside and outside, less potassium leaves. The cell sits closer to threshold.
* Typical values for a nerve cell
- Resting potential: −70 mV
- K⁺ inside / outside: 140 / 4 mmol/L
- Na⁺ inside / outside: 14 / 142 mmol/L
- Equilibrium for K⁺: about −90 mV
- Equilibrium for Na⁺: about +60 mV
+ Potassium: small numbers, large danger
Normal blood potassium is only 3.5–5.0 mmol/L. In kidney failure it can climb above 7. Heart cells then sit closer to threshold, their sodium channels stop recovering, and the heart can stop. This is why potassium is one of the first things doctors check.
x “The pump makes the cell negative”
The pump builds the gradients. The voltage itself comes mostly from potassium leaking out. Stop the pump and the voltage fades slowly, over many minutes, not at once.
^ The Nernst equation, in one line
At body temperature: E = 61 × log(outside ÷ inside), for an ion with one positive charge. For potassium: 61 × log(4 ÷ 140) ≈ −94 mV. For sodium: 61 × log(142 ÷ 14) ≈ +61 mV. The Goldman equation does the same for several ions at once, each weighted by how leaky the membrane is to it.
# Three millimoles from danger
Work out the balance point for potassium at a healthy level of 4 mmol/L, and again when failing kidneys have let it rise to 7. Inside the cell it is 140 both times. Use E = 61 × log₁₀(out ÷ in).
1. Healthy: 4 ÷ 140 = 0.0286, and its logarithm is −1.54. E = 61 × (−1.54) = **−94 mV**.
2. Raised: 7 ÷ 140 = 0.05, and its logarithm is −1.30. E = 61 × (−1.30) = **−79 mV**.
3. The resting potential follows potassium, so the cell ends up almost 15 mV closer to threshold.
= Three millimoles more in a litre, and every nerve and heart cell is on edge. Their sodium channels then no longer recover fully, and the heart beats slower and weaker until it may stop. This is why a potassium of 7 is an emergency.
?num Use E = 61 × log₁₀(out ÷ in). Potassium is 10 outside and 100 inside. What is E, in mV? | -61 | 1 | mV
: log₁₀(0.1) is −1, so E = −61 mV. A tenfold difference is worth 61 mV.
?tf At rest, a nerve membrane is far more leaky to potassium than to sodium. | true
: Roughly 25 to 40 times more. That is why the resting value sits close to potassium’s balance point.
$ lab membrane Move the ions yourself
% recap
- The voltage comes from potassium leaking out through open channels.
- Each ion pulls the voltage towards its own equilibrium potential.
- The pump builds and guards the gradients; it is not the main source of the voltage.

== spark | The spark | 9 | neuron
> A nerve impulse lasts about one thousandth of a second. It is the same size whether you touch silk or hit your thumb with a hammer.
@ axon | live spark=0.6 | labels node myelin
## All or nothing
Nudge the cell a little and it settles back. Push it to about **−55 mV**, the [[threshold]], and it erupts. The [[action potential]] shoots from −70 to about +30 mV and back, and always looks the same. A stronger stimulus gives **more** impulses, not bigger ones.
@ membrane:na | focus na_channel | live ions naopen | labels na_channel
## Up: sodium rushes in
At threshold, voltage-gated sodium channels snap open. Sodium pours in, the inside becomes less negative, and that opens still more sodium channels. This is positive feedback, and it takes less than half a millisecond. The voltage races towards sodium’s +60 mV but never quite gets there.
@ membrane:k | focus k_channel | live ions kopen | labels k_channel
## Down: potassium rushes out
Two things stop the rise. The sodium channels slam an [[inactivation]] gate shut by themselves. And slower potassium channels finally open, letting potassium out. The voltage drops, overshoots a little below rest, and settles.
~ Flushing a toilet
Press the handle gently and nothing happens. Press past a certain point and the whole tank empties, always the same amount. Then you must wait for it to refill.
- Pressing past the point = Reaching threshold
- The full flush = The action potential
- Pressing harder changes nothing = All or nothing
- Waiting for the tank = The refractory period
! Hardly any ions move in one impulse. The “tank” would last for thousands of flushes even with the pump switched off.
? A stronger touch reaches the brain as…
= more impulses per second, on more fibres
- taller impulses, because more sodium flows in
- longer impulses, because the gates stay open
- faster impulses, because the axon warms up
: Every impulse is the same size. Strength is coded by how often they come and how many fibres join in.
@ axon | live spark=0.8 | focus axon myelin
## Why it only goes forwards
Just behind the impulse, the sodium channels are inactivated. They cannot reopen for about a millisecond. This is the [[absolute refractory period]]. It keeps the impulse moving forwards and caps how fast a nerve can fire.
?order Put the action potential in order
1. The membrane reaches threshold
2. Sodium channels open and sodium rushes in
3. Sodium channels inactivate
4. Potassium channels open and potassium leaves
5. The membrane dips below rest, then recovers
: Sodium up, potassium down. The pump tidies up later and plays no part in the fall.
* The action potential
- Threshold: about −55 mV
- Peak: about +30 mV
- Duration in nerve: about 1–2 ms
- Duration in heart muscle: about 250 ms
- Absolute refractory period: about 1 ms
+ How the dentist makes you numb
Lidocaine slips into the nerve and plugs its sodium channels from the inside. No sodium, no upstroke, no message. Thin pain fibres go quiet first, which is why you can still feel pressure when pain is gone. Pufferfish poison blocks the same channel from outside, and there is no antidote.
x “The pump brings the voltage back down”
Repolarisation is potassium leaving through channels. The pump is far too slow. It works in the background to restore the gradients after thousands of impulses.
^ What the Hodgkin–Huxley experiments did
In 1952, Alan Hodgkin and Andrew Huxley clamped the voltage of a squid’s giant axon and measured the current. They split it into a fast sodium part and a slow potassium part, and wrote equations that still predict nerve behaviour. The lab below runs those very equations.
? A drug keeps sodium channels from inactivating. What happens to the impulse?
= It lasts longer
- It gets shorter
- It never starts
- It runs backwards
: Sodium keeps leaking in, so the voltage stays up. Some spider and scorpion venoms do exactly this.
$ lab ap Fire a real simulated axon, then poison it
$ game pilot Fly the voltage yourself, up with sodium and down with potassium
% recap
- Threshold, then all or nothing.
- Sodium in makes it rise; potassium out makes it fall.
- Inactivated sodium channels force a pause and a one-way street.

== synapse | Across the gap | 9 | synapse
> Between two nerve cells is a gap about 30 millionths of a millimetre wide. Electricity cannot jump it. So the message changes language.
@ home | live release=1 | labels terminal vesicles cleft postsynaptic
## Electricity becomes chemistry
When the impulse reaches the terminal it stops being electrical. The terminal releases a chemical, a [[neurotransmitter]], which drifts across the gap and starts a new signal on the other side. The whole relay takes less than a millisecond.
@ cleft | focus calcium_channels vesicles | live release=1 | labels calcium_channels vesicles
## Calcium is the trigger
The impulse opens voltage-gated **calcium channels**. Calcium rushes in and makes [[vesicles]] fuse with the membrane. Each one spills thousands of transmitter molecules into the cleft. Remove calcium from the outside and the impulse still arrives, but nothing is released.
~ A letter across a river
A runner arrives at the river bank. He cannot cross, so he rings a bell. At the sound, clerks throw sealed envelopes into boats. On the far bank, only the right mailbox can open each envelope.
- The runner = The action potential
- The bell = Calcium
- The envelopes = Vesicles full of transmitter
- The right mailbox = The receptor
! Boats sink or are cleared at once. In a synapse, clearing the transmitter is as important as releasing it. Otherwise the message would never end.
@ cleft | focus receptors | live release=1 | labels receptors
## Yes or no
On the far side, the transmitter binds [[receptors]]. **Glutamate** opens channels for sodium and pushes the next cell towards firing. **GABA** opens channels for chloride and holds it back. A single neuron may hear ten thousand such votes, and the hillock counts them.
@ home | live release=1 | focus terminal glia | labels terminal glia
## Clearing up
The signal must end. An enzyme may break the transmitter down, as **acetylcholinesterase** does to acetylcholine. Or pumps pull it back into the terminal, as happens to **serotonin**, **dopamine** and **noradrenaline**. The arms of an **astrocyte** wrap the synapse and mop up what escapes.
? What makes the vesicles fuse and release their transmitter?
= Calcium entering the terminal
- Sodium leaving the terminal
- Potassium entering the cleft
- Receptors pulling on them
: Voltage opens calcium channels, and calcium does the rest.
* Main transmitters
- Acetylcholine: nerve to muscle, vagus nerve
- Glutamate: the main “go” in the brain
- GABA: the main “stop” in the brain
- Dopamine: movement and reward
- Serotonin: mood, sleep, gut
+ When the enzyme is poisoned
Some insecticides (organophosphates) block acetylcholinesterase. Acetylcholine builds up, and everything it controls goes into overdrive: tiny pupils, drooling, a slow heart, wet lungs, twitching and then paralysis. Atropine blocks some of the receptors and pralidoxime can rescue the enzyme.
& The dream that came twice | Graz, Austria, 1920
Does a nerve pass on its message by electricity or by a chemical? In the night before Easter Sunday, Otto Loewi dreamt of an experiment that would decide it. He scribbled it on a slip of paper and fell asleep again. In the morning he could not read his own writing.
The next night, at three o’clock, the idea came back. This time he got up at once and went to the laboratory. He set two beating frog hearts in salt water and stimulated the vagus nerve of the first. It slowed down. Then he gave its fluid to the second heart, which had no nerve at all. **It slowed down too.**
! Something had gone from the nerve into the water. Loewi called it “vagus stuff”. It was **acetylcholine**, the first transmitter ever found, and the one that works between your own nerves and muscles. In 1936 he shared the Nobel Prize.
: Singapore Med J, 2014 | https://pmc.ncbi.nlm.nih.gov/articles/PMC4291908
: Pflugers Arch, 2021 | https://doi.org/10.1007/s00424-021-02580-9
x “A transmitter is excitatory or inhibitory”
The receptor decides. Acetylcholine makes skeletal muscle contract and makes the heart slow down, because the receptors are different.
^ Adding up: space and time
Many synapses firing together is spatial summation. One synapse firing again and again is temporal summation. Both let weak inputs reach threshold. An inhibitory synapse near the hillock can cancel dozens of distant excitatory ones.
? Many antidepressants (SSRIs) work by…
= slowing the return of serotonin into the terminal
- adding new serotonin receptors to the membrane within minutes
- blocking the calcium channels that release serotonin
- speeding up the enzyme that breaks serotonin down
: They block the reuptake pump, so serotonin stays in the cleft longer. The mood benefit takes weeks, because the brain adapts slowly.
?tap receptors | Tap the structures that catch the transmitter.
: These receptors decide whether the message means go or stop.
% recap
- Impulse, calcium, vesicle, transmitter, receptor, clean-up.
- Glutamate usually says go, GABA says stop, but the receptor decides.
- Most drugs that act on the mind or on muscle work at one of these six steps.
