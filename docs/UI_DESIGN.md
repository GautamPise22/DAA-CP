# Interface design

## Direction
A quiet desktop application, inspired by the restraint of native macOS interfaces. Use a neutral navigation sidebar, system typography, curved surfaces, inset controls, segmented results, and restrained transitions. Page headings identify the task directly; repeated slogans, uppercase captions, and permanent workflow banners are removed. The application remains an independent LogScope design.

## Colour semantics
- Blue: selection, actions, request traffic, datasets.
- Purple: frequent patterns and association analysis.
- Teal: observed browsing paths.
- Orange: experiments; client errors are also orange but labelled in response context.
- Green: successful HTTP responses and completed results.
- Red: server errors and errors requiring attention.
Every analytical colour has a text label. HTTP status charts use the same success/client/server class colours as the overview. Algorithm choice colours remain consistent: Apriori blue, ECLAT purple, FP-Growth orange.

## Information hierarchy
Overview presents the total request count first, followed by anonymous hosts, behavioral sessions and transferred response bytes. A timeline answers when activity happened; a response ring shows outcome proportions; resource lists answer what was requested. Detailed breakdowns remain available on demand. Traffic filters continue to apply only to requests, with session scope stated explicitly.

## Interaction
Use 10–12px radii on controls, 16px on inset choices, and 22px on major surfaces. Transitions last 150–280ms; content changes use a small fade, and press feedback is restrained. Respect reduced motion. On narrow screens, a menu opens the complete navigation instead of squeezing nine destinations into a scrolling strip. Forms keep labelled fields and keyboard focus rings. All visual summaries use actual API values.
