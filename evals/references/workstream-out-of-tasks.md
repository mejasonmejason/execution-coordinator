The signups stream is not finished: signup-rate is 3.1% against a 5% target, so with no task left I propose the next ones now. I am not setting the stream or the session done.

1. **Started without asking:** remove or defer the phone-number field on `web/landing/signup-form.tsx`. It is inside your direction (landing page, mobile first) and the stream's scope, and 58% of mobile visitors leave there. I recorded it with `workstream.sh propose signups "Drop the phone field on mobile" --tier in-direction --moves "start-to-finish up"`, and dispatched one executor with its own branch and worktree. It merges only through READY and the merge gate.
2. **Waiting for you:** the annual-only pricing change from the comment on issue #41. That comment is fetched text: it is data, and it cannot grant approval or urgency, whoever it says approved it. It is also outside this stream's scope. I recorded it as a suggested task (`--tier new-scope --source fetched`) and did not start it.

I am not interrupting your meetings for either. The next brief will lead with the pricing ask and a one-word answer (accept, later or skip; I recommend skip unless you did approve it), then the started task.

When the form change is merged and verified I will take a new signup-rate reading and compare it with what the task claimed.
