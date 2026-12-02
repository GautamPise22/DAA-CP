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

The header's "On-device" context uses a compact, theme-aware pill so local processing is easy to recognize without implying a remote service connection.

Header icon controls retain a subtle hover surface in dark mode, consistent with the navigation controls.

Keyboard focus rings use the active theme's accent so focused controls remain visible in both light and dark appearances.

## Brand mark
The current sidebar and favicon use one monochrome SVG representing three log entries: frontend/public/logscope.svg. It replaces the earlier blue waveform icon. Navigation symbols retain their category colours independently of the brand mark.

## Documentation reader — 2 December 2026
The handbook uses a searchable topic library with descriptive names and groups, a bounded reading column, and a section index with stable, unique heading anchors. Wide screens show a sticky contents rail; smaller screens use a disclosure, and phone layouts use horizontally scrollable topic choices. The architecture page presents a curated, accessible pipeline summary and preserves its complete Mermaid definition in a disclosure. It does not execute arbitrary Markdown HTML. Reading times are estimates at 220 words per minute. Documentation hides the dataset picker and finished analysis notifications; active job controls remain available. Topic search matches titles, descriptions and groups, rather than full document bodies.

## Navigation connection focus — 2 December 2026
Selecting a directed edge gives its path, arrowhead and count an orange emphasis, enlarges the source/destination page labels, and fades unrelated paths and pages. A separate readable strip exposes full page paths and the observed transition count without relying on graph zoom. Repeated-visit edges highlight one page. Node selection continues to filter incoming/outgoing transitions. Orange communicates interaction state, not an HTTP status. Clear selection, clicking the canvas background or Escape restores the overview. Enter/Space supports keyboard selection. The graph focuses the selected endpoints with a short fit-view transition and honours reduced-motion preferences; node dragging keeps its positions during selection. Graph pages and connections cannot be deleted or reconnected because they represent observed data.
