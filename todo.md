The next goal will be improving the detection so we can trust it more, especially avoiding the "no definition" case, before we run it at scale.

From looking at the results - the most common issue right now are words like "Antes de" (which appears in the dictionary separately and should probably be studied separately)

What we need to do here is also check a word before and after, and check if it exists in the dictionary, and if so add the meaning. I think this wil will fix the cases where there is no verb being conjugated (support for conjugated verbs is something we might need to do after that).

After that maybe try a bigger scale check and see what other problems we have. I wonder if supporting verbs is the next step.

We might also want to go over existing sense picks (maybe at random) and see if we think they are accurate (so far it feels like most picks that are not null are pretty good).
