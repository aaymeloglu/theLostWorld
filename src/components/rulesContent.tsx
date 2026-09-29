/** Player-facing summary of docs/rules-reference.md, checked against the game engine. */
export const RULES_TOPICS = [
  {
    title: 'Quick start',
    content: <>
      <p><strong>Earn 25 Victory Points, then escape the plateau.</strong> Discover hidden sites,
        collect specimens on adventures, and find an escape item before a rival expedition gets away.</p>
      <h4>Your first expedition</h4>
      <ol>
        <li><strong>Pack eight Tools.</strong> Choose at most two of any one Tool. Weapons count
          toward your eight; combined Tool sets count as one choice.</li>
        <li><strong>Leave Camp.</strong> Roll two dice, select the highlighted destination on the
          outer track, then select a highlighted hex on the plateau. Track actions are skipped
          when your turn starts in Camp.</li>
        <li><strong>Explore and take adventures.</strong> Enter hidden sites to reveal them.
          Start a turn at a red-star Landmark to choose its adventure instead of rolling for the track.</li>
        <li><strong>Prepare your escape.</strong> Find an escape item, reach its matching Landmark,
          and reach the adventure’s final Escape frame with at least 25 VP.</li>
      </ol>
      <h4>Reading the game</h4>
      <p>The top bar shows the current player and phase. The action panel prompts your next
        decision; highlighted spaces show legal destinations. Player panels track VP and equipment.
        Open your card inventories to inspect cards and their available actions.</p>
      <p>The game auto-saves after actions. Use <strong>Save Game</strong> for one of five manual
        slots, or <strong>Load Game</strong> to resume a saved expedition.</p>
    </>,
  },
  {
    title: 'Taking a turn',
    content: <>
      <p>At the start of your turn, choose movement or an available adventure at your current
        Landmark. An adventure takes the place of your normal track-and-map movement.</p>
      <h4>A movement turn</h4>
      <ol>
        <li><strong>Move on the outer track.</strong> Roll two dice and move that many squares
          in your figure’s facing direction, observing corner restrictions.</li>
        <li><strong>Resolve the track action.</strong> Carry out the square’s instruction,
          including any Events, battles, or chases, before moving on the plateau.</li>
        <li><strong>Move on the plateau.</strong> Move up to the hex allowance printed on your
          track square. You may use less movement or stay where you are.</li>
        <li><strong>End your turn.</strong> Resolve any remaining choices, then pass play to the
          next expedition. An extra turn lets you act again.</li>
      </ol>
      <h4>Camp and lost turns</h4>
      <p>Camp is safe: Creatures cannot enter and Expeditions cannot fight there. If you start
        in Camp, ignore the track square’s action but still use its hex movement allowance.</p>
      <p>Returning to Camp after defeat costs your next turn. Hazards and Events can also cost
        turns; multiple lost turns accumulate.</p>
      <h4>An adventure turn</h4>
      <p>Keep resolving adventure frames until you complete or are forced to exit the adventure,
        including any resulting chase. The whole adventure counts as one turn.</p>
    </>,
  },
  {
    title: 'The movement track',
    content: <>
      <p>Your figure moves around the outer track; your pawn explores the hex map. The square
        your figure lands on determines both an action and your pawn’s movement allowance.</p>
      <h4>Corner gates</h4>
      <p>You can pass a corner only with at least the VP printed in its arrow, and only once
        per corner per expedition. Otherwise, count the corner as a square entered, reverse
        direction, and finish your move back along the same side. If eligible to pass, you must.</p>
      <h4>The six track actions</h4>
      <dl>
        <dt>Climb a Tree</dt><dd>Privately peek at one hidden site. It stays unrevealed for other players.</dd>
        <dt>Find a Trail</dt><dd>Take an extra turn after this one; choose movement or an adventure.</dd>
        <dt>Move a Creature</dt><dd>Move one visible Creature one legal hex and/or declare an
          attack against an Expedition in its hex. It can attack without moving.</dd>
        <dt>Experience</dt><dd>Draw one Experience Card.</dd>
        <dt>Event</dt><dd>Draw an Event Card and resolve it as directed.</dd>
        <dt>Find a Tool</dt><dd>Take one Tool from the remaining supply, if any.</dd>
      </dl>
      <p>These actions do not apply when your turn starts in Camp. Solitaire changes how
        Creatures move; see the Solitaire topic.</p>
    </>,
  },
  {
    title: 'Exploring the plateau',
    content: <>
      <p>Move between adjacent hexes in any combination of directions, up to your allowance.
        Stop when you enter a hidden site or a hex occupied by a Creature. Entering a Creature’s
        hex alone does not start a battle in multiplayer.</p>
      <p>You need a <strong>Canoe</strong> to enter the Central Lake, but not its six Lakeshore hexes.</p>
      <h4>What a hidden site can reveal</h4>
      <dl>
        <dt>Landmarks</dt><dd>Red-star sites offer adventures. Discovering a Landmark may summon
          its Creature and award the VP printed on the tile. Already visible Landmarks give no discovery VP.</dd>
        <dt>Hazards</dt><dd>Bamboo Brake and Carnivorous Plant Patch cost your next turn.
          The Plant Patch also costs a Tool. Pit Trap costs a Tool on entry. These hazards stay
          on the map and apply again on later visits.</dd>
        <dt>Escape items</dt><dd>Keep the Rope, Lost Map, or Tarpaulin to use at its matching escape Landmark.</dd>
        <dt>Abandoned Camp</dt><dd>Take up to three Tools from the remaining supply.</dd>
        <dt>Shortcut</dt><dd>Take an immediate extra movement turn.</dd>
        <dt>Nothing Here</dt><dd>Your exploration still ends your movement, even without a discovery.</dd>
      </dl>
      <p>Ending your turn at the <strong>Watering Place</strong> draws an Event Card.</p>
    </>,
  },
  {
    title: 'Adventures',
    content: <>
      <p>The 15 red-star Landmarks correspond to adventure charts A–O. Start your turn at an
        eligible Landmark and choose <strong>Have Adventure</strong>.</p>
      <ol>
        <li>Useful Tools award the Experience Cards shown on the chart. Duplicate Tools do not
          multiply that bonus.</li>
        <li>Roll one die or play an Experience Card’s movement value to advance through numbered frames.</li>
        <li>Resolve the frame you land on: it may award VP, draw cards, require an item choice,
          change your next move, or start a battle.</li>
        <li>Continue until a frame completes or exits the adventure, or an Event or defeat forces you out.</li>
      </ol>
      <h4>Details that matter</h4>
      <p>Overshooting the last frame stops you on it. Moving backward past frame 1 exits the
        adventure. You cannot voluntarily leave mid-adventure.</p>
      <p>Filming rewards require a <strong>Camera</strong>. Other Tools are required for a reward
        only when that frame says so. Ordinary Tools remain usable unless an instruction removes them.</p>
      <p>Return all Experience Cards when you leave an adventure; completing it then awards one
        fresh Experience Card. If chased, you may use your cards until the chase ends.</p>
      <h4>Returning to an adventure</h4>
      <p>You may retry an adventure you exited before completion. Completed adventures normally
        cannot be repeated. Indian Caves, Geyser, and Pinnacle allow escape attempts on repeat
        visits, but those repeats award no VP.</p>
    </>,
  },
  {
    title: 'Combat & chases',
    content: <>
      <p>Battles come from adventure frames, Events, a declared Creature attack, or another
        Expedition ending its turn in your hex and attacking. Camp forbids combat.</p>
      <h4>Fighting a Creature</h4>
      <ol>
        <li>The Creature rolls one die and adds its base strength. Indians and Apemen use their
          stronger home strength at their home Landmark.</li>
        <li>After seeing that total, choose your weapons. Your Expedition rolls one die, plus
          one per Rifle used (up to two), plus one for an Allies weapon (up to one).</li>
        <li>Compare totals. A win or tie lets you stay and continue. A loss begins a chase to Camp.</li>
      </ol>
      <p>Each Rifle starts with five clips; each Allies weapon lasts three battles. Each use
        spends one charge. A <strong>Gas Bomb</strong> automatically defeats a Creature and is
        discarded. It cannot be used against another Expedition.</p>
      <h4>Fighting another Expedition</h4>
      <p>The attacker declares weapons first, then the defender, before either rolls. The
        winner chooses one Experience Card, non-weapon Tool, or declared Escape Event Card from
        the loser. The loser returns to Camp and loses the next turn. A tie takes nothing from either side.</p>
      <h4>Being chased</h4>
      <p>The Expedition and Creature alternate die rolls, Expedition first. The Creature’s
        pursuit rating determines its starting distance behind you. Each catch costs a Tool or
        Experience Card, or 1 VP if neither remains. Event Cards and escape items are protected.</p>
      <p>Shortcuts move you ahead; rough terrain pushes you back. A dinosaur encounter distracts
        your pursuer and sends you to Camp. Reaching Camp also ends the chase. Either way, you
        lose your next turn. Weapons cannot be fired during a chase.</p>
    </>,
  },
  {
    title: 'Cards & equipment',
    content: <>
      <h4>Experience Cards</h4>
      <p>Use a card’s movement value instead of a roll, or use its printed special benefit.
        A single card cannot do both, and movement values cannot be combined. Follow each card’s
        timing instructions; the available controls show when a special can be used.</p>
      <p>You may hold at most five Experience Cards. Used cards return to the bottom of the deck.
        Leaving an adventure returns your entire Experience hand.</p>
      <h4>Event Cards</h4>
      <p>Immediate Events resolve when drawn. Optional Events stay in your hand until you play
        them and meet their requirements. Inspect a card for its full instructions. Played Events
        return to the deck, except declared escape cards, which remain displayed as escape items.</p>
      <h4>Tools and losses</h4>
      <p>Tools grant adventure bonuses and specific abilities. The Food Stores &amp; Flashlight
        and Hose &amp; Protective Clothing sets each count as a single Tool. A Lariat is not an
        escape Rope.</p>
      <p>Ordinary Tools are reusable unless explicitly lost. Rifles, Allies, and Gas Bombs have
        limited uses. Losing a Tool does not remove VP it already earned.</p>
      <p>If ordered to lose a Tool, Experience Card, or ammunition you do not have, lose 1 VP
        instead, down to zero. Solitaire has a stricter Tool-loss rule.</p>
      <h4>Trading</h4>
      <p>When your turn ends in the same hex as other Expeditions (Camp included), you may offer
        them trades before any attack. Tools, Escape items, VP, and Experience Cards can change
        hands; other Event Cards and Allies cannot. A combined Tool marker trades as one Tool,
        and a Rifle keeps its ammunition.</p>
      <p>Rivals’ Experience Cards stay hidden, so ask for a number of them; if the other
        Expedition accepts, it chooses which to hand over. No trade may leave anyone holding more
        than five Experience Cards. You may make as many offers as you like until you attack or
        end your turn. Computer Expeditions answer offers but never propose them.</p>
    </>,
  },
  {
    title: 'Victory & escape',
    content: <>
      <p><strong>25 VP alone does not win.</strong> You must reach a matching adventure’s final
        Escape frame with the required escape item and at least 25 VP at that moment.</p>
      <table>
        <caption>Match your escape item to a Landmark</caption>
        <thead><tr><th scope="col">Landmark</th><th scope="col">Discovery</th><th scope="col">Or declared Event</th></tr></thead>
        <tbody>
          <tr><th scope="row">Geyser (D)</th><td>Tarpaulin</td><td>Card 23</td></tr>
          <tr><th scope="row">Indian Caves (F)</th><td>Lost Map</td><td>Card 22</td></tr>
          <tr><th scope="row">Pinnacle (I)</th><td>Rope</td><td>Card 21</td></tr>
        </tbody>
      </table>
      <h4>Prepare, travel, escape</h4>
      <ol>
        <li>Discover an escape tile, or complete an escape Event Card’s task and play it to
          declare it as an escape item. Simply holding the card is not enough.</li>
        <li>Travel to the matching Landmark and take its adventure.</li>
        <li>Reach its final Escape frame with the item and 25 or more VP. You can begin the
          adventure below 25 VP if you earn enough along the way.</li>
      </ol>
      <p>Completing the adventure at an earlier frame does not escape. If you fail to escape,
        you can attempt that adventure again on a later turn. Repeating a completed escape
        adventure awards no VP.</p>
      <p>The first Expedition to escape with the required score wins.</p>
    </>,
  },
  {
    title: 'Solitaire',
    content: <>
      <p><strong>Escape within 40 turns.</strong> Reach an Escape frame with the matching item
        and at least 25 VP to win before time runs out.</p>
      <h4>The clock</h4>
      <p>A complete adventure counts as one turn, regardless of how many frames you visit.
        Lost turns count against the limit. Extra turns from Find a Trail and Shortcut are free.</p>
      <h4>The volcano</h4>
      <p>If the Lava Pit has been discovered, drawing Volcano Erupts activates the eruption
        threat. A subsequent movement-track roll of 11 or 12 destroys the plateau. Once the
        threat is active, escaping with fewer than 25 VP counts as a tie; the matching escape
        item is still required. The Event has no effect before the Lava Pit is discovered.</p>
      <h4>Moving Creatures</h4>
      <p>Each movement-track dice roll also selects a Creature using the Creature Chart.
        Direction and distance rolls move it before the track action resolves. On a Move a
        Creature square it moves toward your Expedition instead. Using an Experience Card
        for track movement avoids this automatic Creature movement.</p>
      <p>A moving Creature attacks when it reaches your hex, or if it starts there when selected.
        Discovering its Landmark alone does not trigger this attack. Camp remains safe.</p>
      <h4>Protect your equipment</h4>
      <p>If instructed to lose a Tool when you have none, your Expedition is killed and the
        game ends. Keep spare equipment as well as your escape item.</p>
    </>,
  },
  {
    title: 'About this adaptation',
    content: <>
      <p>This is an unofficial fan adaptation of <em>Dinosaurs of the Lost World</em>, the 1987
        Avalon Hill board game. It is not affiliated with, endorsed by, or sponsored by Avalon
        Hill or Hasbro. <em>Dinosaurs of the Lost World</em> and Avalon Hill are trademarks of
        their respective owners.</p>
      <h4>Credits</h4>
      <p>The setting comes from Arthur Conan Doyle’s novel <em>The Lost World</em> (1912). The
        artwork was generated with AI image models for this project. Type is set in Crimson Text
        and IM Fell English.</p>
      <p>The computer opponent’s judgment calls are made by Jev, TypeSafe’s decision model, when
        it is available.</p>
    </>,
  },
]
