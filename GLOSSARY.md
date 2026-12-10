# NochOUT!

A two-player, real-time, Street Fighter-style browser fighting game where the only two **Fighters** are pixel-art likenesses of the two **Players**.

## Language

### People and characters

**Player**:
One of the two real people playing, each on their own device.
_Avoid_: User, client, peer

**Fighter**:
The on-screen character a **Player** controls; one per **Player**, each wearing that Player's likeness.
_Avoid_: Character, avatar, hero

**Skin**:
The visual appearance of a **Fighter**: a body sprite set plus that Player's hair and outfit colours. The two Fighters have different Skins but one shared **Moveset**, apart from each Fighter's own **Special Move**.
_Avoid_: Costume, model

**Portrait**:
A larger pixel-art picture of a **Player**'s face, shown beside the health bar and on the versus and win screens. This is where the Player's likeness lives; the in-fight **Fighter** is too small to carry a face.
_Avoid_: Avatar, headshot, profile picture

**Moveset**:
The complete set of actions a **Fighter** can perform: walk, crouch, jump, punch, kick, Hook (back+punch), Lunge Punch (forward+punch), Uppercut (crouch+punch), Spin Kick (forward+kick, two hits; Noche only, Stefan does a plain kick), Jump Kick (kick in the air), Throw (Block+punch up close; cannot be Blocked), **Block** and **Special Move**. A clean Uppercut, Jump Kick or Throw knocks the target down (an Uppercut first throws them into the air); while down a **Fighter** cannot be hit, then gets up. Punch, kick and Special Move act on a new press, not while the button is held.
_Avoid_: Abilities, kit

### Combat

**Special Move**:
A **Fighter**'s own signature attack, triggered by a dedicated button when that Fighter's **Special Bar** is full, which it empties. It opens with a **Cinematic**; then Stefan throws a fireball in Too Hot 2 Handle (a heavy projectile; *Meteor* in code) and Noche charges across the stage in Ice Ice Baby (*Frost Rush* in code). A clean hit from either knocks the target down.
_Avoid_: Super, ultimate, hadouken

**Special Bar**:
A **Fighter**'s bar that fills as they land hits and as they take hits, and starts every **Round** empty. A full bar buys one **Special Move**. A Special Move that lands fills only the bar of the Fighter it hit.
_Avoid_: Cooldown, meter, energy

**Cinematic**:
The short cutscene that opens a **Special Move**. The fight is frozen for both **Players** while it plays.
_Avoid_: Cutscene, intro, super freeze

**Block**:
Holding the Block button to take reduced damage from an attack. A blocking **Fighter** stands (or crouches) still.
_Avoid_: Guard, defend, parry

**KO**:
The moment a **Fighter**'s health reaches zero, ending the **Round**.
_Avoid_: Death, kill

### Match structure

**Round**:
One fight that lasts until a **KO**; there is no time limit.

**Match**:
A best-of-three series of **Rounds** between the two **Players**, followed by an offer to rematch.
_Avoid_: Game, session, battle

**Entrance**:
The short scene after the versus screen in which both **Fighters** walk onto the stage before a **Match**'s first **Round**. Neither **Player** has control until it ends; the FIGHT! callout then marks the fight as live.
_Avoid_: Intro, walk-in, Cinematic (that one opens a Special Move)

**Input Delay**:
The fixed number of frames between a **Player** pressing a button and their **Fighter** acting on it, identical on both devices for the whole **Match**.
_Avoid_: Lag, latency, ping
