/** Player-facing summary of docs/rules-reference.md, checked against the game engine. */
export const RULES_TOPICS = [
  {
    title: 'Quick start',
    content: <>
      <p><strong>Be the first to escape with at least 25 victory points (VP).</strong> You earn
        points by discovering landmarks and taking adventures.</p>
      <ol>
        <li>Pack eight tools, including any weapons. Take at most two of each kind.
          A set of tools counts as one.</li>
        <li>Roll the dice. Your figure moves along the outer track automatically
          when there’s only one possible move. On your first turn out of Camp, skip the
          square’s action.</li>
        <li>Look at the number on your square. That’s how many hexes you can move on
          the plateau. Choose a highlighted hex or stay put.</li>
        <li>Stop at a red star to take an adventure <strong>next turn</strong>.
          Choose <strong>Have Adventure</strong> before you roll.</li>
      </ol>
      <p>Found a Rope, Lost Map or Tarpaulin? See <strong>Victory &amp; escape</strong> for
        the route it opens.</p>
      <p>The game saves automatically. Use <strong>Save Game</strong> to keep a separate
        copy in one of five slots.</p>
    </>,
  },
  {
    title: 'Taking a turn',
    content: <>
      <p>If you start at a red star, you can take its adventure instead of rolling.
        The whole adventure takes one turn, including any chase.</p>
      <ol>
        <li>Roll two dice. Move that many squares in the direction your figure faces.
          You may have to turn back at a corner.</li>
        <li>Follow the instruction on your square. Finish any events, battles or chases
          before moving on the plateau.</li>
        <li>Move up to the number of hexes printed on the square. You can stay put.</li>
        <li>End your turn. If you earned an extra turn, play again.</li>
      </ol>
      <h4>Camp</h4>
      <p>Creatures can’t enter Camp and expeditions can’t fight there. When you start
        in Camp, use the number on your track square and skip its action.</p>
      <p>Returning to Camp after a defeat costs you your next turn. Lost turns from
        hazards and events add up.</p>
    </>,
  },
  {
    title: 'The movement track',
    content: <>
      <p>The words on your square tell you what to do. The number tells you how far
        your pawn can move on the plateau.</p>
      <h4>Corner gates</h4>
      <p>Pass a corner if you have the VP shown on its arrow and haven’t passed it before.
        Otherwise, count the corner as one square, turn around and finish your move
        along the same side.</p>
      <h4>Track actions</h4>
      <dl>
        <dt>Climb a Tree</dt><dd>Peek at a hidden site. It stays hidden from everyone else.</dd>
        <dt>Find a Path</dt><dd>Take an extra turn. You can move or take an adventure.</dd>
        <dt>Move a Creature</dt><dd>Move a creature one hex or leave it in place.
          You can have it attack a rival in the same hex.</dd>
        <dt>Experience</dt><dd>Draw an Experience Card.</dd>
        <dt>Event</dt><dd>Draw an Event Card and follow its instructions.</dd>
        <dt>Find a Tool</dt><dd>Draw a tool if any remain.</dd>
      </dl>
      <p>Skip these actions when you start in Camp. In solitaire, creatures move
        on their own. See <strong>Solitaire</strong> for the dice rolls.</p>
    </>,
  },
  {
    title: 'Exploring the plateau',
    content: <>
      <p>Move to adjacent hexes in any direction.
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
        <dt>Nothing Here</dt><dd>Stop here for this turn.</dd>
      </dl>
      <p>Ending your turn at the <strong>Watering Place</strong> draws an Event Card.</p>
    </>,
  },
  {
    title: 'Adventures',
    content: <>
      <p>Each red star has an adventure chart. If you start your turn there,
        choose <strong>Have Adventure</strong> before rolling for the track.</p>
      <ol>
        <li>Check the chart for useful tools. Each one earns you the Experience Cards
          shown. A second copy earns no extra cards.</li>
        <li>Roll one die or use the number on an Experience Card. Move ahead that many frames.</li>
        <li>Follow the instructions in the frame you land on, then move again.
          Keep going until you finish or a frame, event or defeat sends you out.</li>
      </ol>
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
      <p>Each Rifle starts with five clips. Each Allies weapon lasts three battles. Each use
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
      <p>Shortcuts move you ahead. Rough terrain pushes you back. A dinosaur encounter distracts
        your pursuer and sends you to Camp. Reaching Camp also ends the chase. Either way, you
        lose your next turn. Weapons cannot be fired during a chase.</p>
    </>,
  },
  {
    title: 'Cards & equipment',
    content: <>
      <h4>Experience Cards</h4>
      <p>Use a card’s movement value instead of a roll, or use its printed special benefit.
        Choose one use per card. You can’t add movement values together. Each card tells
        you when you can use its special ability.</p>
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
        hands. Other Event Cards and Allies cannot. A combined Tool marker trades as one Tool,
        and a Rifle keeps its ammunition.</p>
      <p>Rivals’ Experience Cards stay hidden, so ask for a number of them. If the other
        Expedition accepts, it chooses which to hand over. No trade may leave anyone holding more
        than five Experience Cards. You may make as many offers as you like until you attack or
        end your turn. Computer Expeditions answer offers but never propose them.</p>
    </>,
  },
  {
    title: 'Victory & escape',
    content: <>
      <p>To win, reach the last frame of one of these adventures with the matching
        escape item and at least 25 VP. Points earned on the way count.</p>
      <table>
        <caption>Match your escape item to a Landmark</caption>
        <thead><tr><th scope="col">Landmark</th><th scope="col">Discovery</th><th scope="col">Or declared Event</th></tr></thead>
        <tbody>
          <tr><th scope="row">Geyser (D)</th><td>Tarpaulin</td><td>Card 23</td></tr>
          <tr><th scope="row">Indian Caves (F)</th><td>Lost Map</td><td>Card 22</td></tr>
          <tr><th scope="row">Pinnacle (I)</th><td>Rope</td><td>Card 21</td></tr>
        </tbody>
      </table>
      <p>Find the item on the plateau or use the Event Card in the same row.
        To use a card, complete its task and play it to declare your escape item.</p>
      <p>If the adventure ends early or you’re missing points or equipment, try again
        on a later turn. Once you’ve completed the adventure, you can still escape
        that way, but you won’t earn any more points from it.</p>
    </>,
  },
  {
    title: 'Solitaire',
    content: <>
      <p><strong>Escape within 40 turns.</strong> Reach an Escape frame with the matching item
        and at least 25 VP to win before time runs out.</p>
      <h4>The clock</h4>
      <p>A complete adventure counts as one turn, regardless of how many frames you visit.
        Lost turns count against the limit. Extra turns from Find a Path and Shortcut are free.</p>
      <h4>The volcano</h4>
      <p>If you draw Volcano Erupts before discovering the Lava Pit, nothing happens.
        Draw it after finding the pit and the next roll of 11 or 12 on the track
        destroys the plateau. Until then, you can escape with fewer than 25 VP for
        a tie. You still need the matching escape item.</p>
      <h4>Moving Creatures</h4>
      <p>Each movement-track dice roll also selects a Creature using the Creature Chart.
        Direction and distance rolls move it before the track action resolves. On a Move a
        Creature square it moves toward your Expedition instead. Using an Experience Card
        for track movement avoids this automatic Creature movement.</p>
      <p>A moving Creature attacks when it reaches your hex, or if it starts there when selected.
        Discovering its Landmark alone does not trigger this attack. Camp remains safe.</p>
      <h4>Running out of tools</h4>
      <p>If you have to give up a tool and have none left, you lose the game.</p>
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
    </>,
  },
]
