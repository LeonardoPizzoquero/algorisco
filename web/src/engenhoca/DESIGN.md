# Design notes: contraption

**Subject.** A chain reaction that delivers a message. **Audience.** Anyone who gets the link, mostly on a phone, and whoever wants to
surprise them. **Primary job.** Write a message, send the link; or let the ball go and watch until the picture appears.

The page is the wall of a workshop: hardboard with holes, painted the yellow of old toys, with tools hanging at the sides. The machine
is made of toys. The form is the paper tag of a parcel.

## Tokens

| Name  | Hex       | Role                                 |
| ----- | --------- | ------------------------------------ |
| Wall  | `#F3B61F` | the hardboard                        |
| Tin   | `#1D7F95` | the tank                             |
| Kraft | `#CFA36C` | the tag and the card                 |
| Red   | `#C9271B` | the name, and the button that starts |
| Blue  | `#1B62A3` | the button that sends                |
| Ink   | `#2B1807` | text                                 |

The toys use eight enamels, in `scene/paint.ts`. The name is in Bowlby One, the rest in Cabin, and the words made of marbles in Anton,
which is narrow enough to be read with only five marbles for each letter.

## Principles

- **Everything is a real thing, and nothing floats.** A part of the simulation without a toy is not allowed: rulers and shelves have
  brackets, wheels have hubs, the pendulum has a hook.
- **The end has a cause.** The ball goes down beside the tank, falls on a lever, the lever pulls a plate, and the marbles fall through
  its holes. A machine is accepted only when the lever really turns.
- **The tank keeps the secret.** The order of the marbles in the tank already looks like the picture, so the tank is made of tin, with a
  narrow window that shows only how full it is.
- The camera follows the ball, looks ahead of it, and stops for the picture.
- Sound starts with the click that lets the ball go, and can be turned off. There are no recordings: every knock is made from what the
  ball hits, and the xylophone plays its real notes.
