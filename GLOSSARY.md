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
The visual appearance of a **Fighter**: a body sprite set plus that Player's hair and outfit colours. The two Fighters have different Skins but one shared **Moveset**.
_Avoid_: Costume, model

**Portrait**:
A larger pixel-art picture of a **Player**'s face, shown beside the health bar and on the versus and win screens. This is where the Player's likeness lives; the in-fight **Fighter** is too small to carry a face.
_Avoid_: Avatar, headshot, profile picture

**Moveset**:
The complete set of actions a **Fighter** can perform: walk, dash (Block+forward), crouch, jump, punch, kick, Hook (back+punch), Lunge Punch (forward+punch), Spin Kick (forward+kick, two hits), Jump Kick (kick in the air), **Block** and **Special Move**. A clean Lunge Punch or Jump Kick knocks the target down; while down a **Fighter** cannot be hit, then gets up.
_Avoid_: Abilities, kit

### Combat

**Special Move**:
A projectile attack triggered by a dedicated button and gated by a **Cooldown**.
_Avoid_: Super, ultimate, hadouken

**Cooldown**:
The time after a **Special Move** during which that **Fighter** cannot use it again.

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

**Input Delay**:
The fixed number of frames between a **Player** pressing a button and their **Fighter** acting on it, identical on both devices for the whole **Match**.
_Avoid_: Lag, latency, ping
