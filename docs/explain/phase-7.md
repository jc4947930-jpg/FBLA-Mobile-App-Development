# Phase 7 — Today and Recap

Today is the screen you use while a trip is happening. Recap is the screen you use after it is over. Start a trip and a Today link appears. Complete the trip and that link is replaced by Recap. Planning a trip shows neither.

## What you can do

On an active trip, Today shows an **Up next** card: the title, how long until it starts (or "Happening now"), the location, who is going, and the clock times. Under that is the rest of today, in time order. An activity that has already ended is still on the list, but it is not "up next." Other days are not on this screen.

**Add expense** opens the budget. **Post update** writes a normal feed update after the same text check the feed uses. **Open in Maps** uses the location on that activity. If it has no location, the button stays off and the screen says to add one on the plan.

**Remind me 30 minutes before** is optional. The screen first explains that the reminder stays on this phone and is not sent anywhere, and that Android will ask for permission. The button is the moment we ask. If you allow it, Tagalong schedules one local notification for 30 minutes before the next activity starts. Tapping it again replaces that one reminder. If the activity starts in under 30 minutes, or it has already started, the screen says why no reminder was set. Nothing is scheduled in the past.

On a completed trip, Recap shows the number of days, the number of activities, the total spent, each person's paid amount and share, the biggest expense, and how much of the checklist is done. The total and the per-person lines are the same sentences as the budget screen, from the same functions, so they cannot drift apart. A test builds a trip with an uneven split (34, 33, and 33 cents) and checks the recap against those budget functions.

The recap card is the same words, drawn as a page that is 1080 pixels wide and 1350 pixels tall, with the Tagalong mark: three connected dots and a map pin. **Save recap card** turns that page into a PNG. **Export JSON** downloads the trip, travelers, activities, expenses, settlements, checklist, feed, and polls. **Export itinerary** downloads a plain-text schedule and also shows that text on the screen so it can be read without opening the file.

## Where the code lives

- `src/features/trips/sectionTabs.ts` decides which links exist. Planning: Plan and Budget. Active: those plus Today. Completed: Plan, Budget, and Recap. The trip page adds Today or Recap next to the links from earlier phases.
- `src/features/today/todayModel.ts` picks today's activities, the one that has not ended, the "in 2 hours" line, and whether a 30-minute reminder is still in the future.
- `src/features/today/components/TodayScreen.tsx` is the view. `hooks/useToday.ts` loads the trip and handles the three quick actions.
- `src/services/today.ts` reads the trip, travelers, and activities. Posting an update calls the feed service from Phase 6.
- `src/services/notify.ts` is the only file that talks to the notification plugin. It returns a `Result`.
- `src/features/recap/recapModel.ts` builds the stats, the JSON text, and the plain itinerary.
- `src/features/recap/RecapCard.tsx` is the 1080×1350 page. `recapPng.ts` turns that HTML into a PNG.
- `src/services/recap.ts` loads every row the export includes.
- `src/features/budget/budgetModel.ts` holds `totalSpentSentence` and `personSpendSentence`. The budget screen and the recap both call them.

## Patterns to name

**The trip status picks the screen.** The same forward-only status from Phase 3 (planning, then active, then completed) decides which tab exists. A test checks all three.

**One function for a number the judge will compare.** Recap does not add up money on its own. It calls `totalSpent`, `personRows`, and the sentence helpers the budget screen renders. The test fails if those lines stop matching.

**A plugin stays behind a service.** The screen never imports the notification plugin. `scheduleReminder` checks permission, creates the Android channel, and schedules with `Schedule.at`. The UI explains the permission before that call.

## Five questions a judge might ask

**1. Why does Today disappear when the trip is completed?**
Today is for a trip that is happening now. Recap is the summary after it ends. `tabsFor` adds Today only when the status is active, and Recap only when it is completed. Starting the trip and then completing it changes the links on the trip page. Opening the old address while the trip is in the other state shows a sentence that says which status that screen needs.

**2. How do you know the recap totals match the budget?**
Both screens call `totalSpent` and `personRows` in `budgetModel.ts`, then `totalSpentSentence` and `personSpendSentence` for the words. A person's "paid" amount is the sum of expenses they paid. Their "share" is the sum of their rows in `expense_shares`. The recap test uses a $1.00 split into 34, 33, and 33 cents plus two $5.00 expenses, and expects the recap cents and the sentences to equal what those budget functions return, including "Total spent USD 11.00" and "Alex paid USD 1.00, their share is USD 5.34." The biggest expense uses `expenseMoneyLabel`, the same title-and-amount line as the budget list. A tie keeps the title that comes first alphabetically, so Museum wins over Zoo when both are $5.00.

**3. What happens when someone taps the reminder, and where does it go?**
The paragraph above the button says the reminder stays on the phone and is not sent anywhere. The tap then checks notification permission and, if it is off, asks Android. If the answer is not allowed, nothing is scheduled and the screen says notifications stay off. If it is allowed, one notification is scheduled for 30 minutes before the activity starts, on a channel named "Trip reminders." A second tap cancels that same id and sets it again, so reminders do not pile up. The time is computed in `reminderInstant`. If that moment is not still in the future, the button is not shown.

**4. How does the recap card become a PNG, and why is it 1080 by 1350?**
The card is a normal HTML article with inline styles, 1080 pixels wide and 1350 tall, so it is a portrait image. Saving it wraps that HTML in an SVG `foreignObject` and draws the SVG onto a canvas of those same dimensions, then exports `image/png`. A test checks the article's size and that the canvas is 1080 by 1350. Some phone webviews draw that SVG blank. If the corner pixel is empty, or the image fails, the same words are drawn straight onto a new canvas, including the three dots and the pin, still at 1080×1350.

**5. What is the difference between Export JSON and Export itinerary?**
JSON is the trip's saved rows: the trip, travelers, activities, expenses and shares, settlements, checklist, feed, and polls. That is the backup. The plain-text file is only the schedule a person can read: the trip name, each day, and each activity with its time, location, and who is going. The text is also shown on the recap screen after export. Neither export needs a network.
