# NestHub master development blueprint
Version 1 · 20 December 2026

## Scope and decisions
NestHub is the franchise management and intelligence center for The Little Nest. NestGuide remains the classroom source, NestHome the parent experience, Ads Journey the acquisition and Messenger sales/service source, and Xano is the shared source of truth. Existing NestHub authentication and operational workflows must remain working. Initial version is oversight-first; only established operational actions are writable until explicit permissions and validation are agreed. Tuition/collections only, not expense, payroll or P&L. Meta advertising pulls are deferred about one month (Phase 2); do not show invented spend or acquisition costs. Mark obsolete tables/APIs, do not delete.

## Design
One responsive application, same API/data. Below 768 px bottom navigation: Home, School, Growth, Inbox, More. 768–1023 px compact sidebar. 1024 px+ full sidebar. Desktop navigation: Overview, My Playschool, Learning, Parent Experience, Sales & Marketing, Communications, Tuition & Collections, My Franchise. More opens Learning, Parent Experience, Collections, My Franchise. Home prioritizes tasks and upcoming sessions, then business metrics, occupancy/trends, parent experience, collections and activity. Cards link to detail lists. Use clear date ranges and distinguish missing from zero. Green brand palette and neutral background; amber attention, no colorful gradient. Responsive tables with scroll initially; improve mobile list/card presentation during live implementation. A separate static preview under preview/ is intentionally public, fictional, and does not authenticate, access Xano, submit actions or change live records.

## Current implementation to preserve
Main repo TheLittleNestPlayschool/NestHub: index.html (~80 KB) contains app/styles/login/calendar/roster/messages/action requests, nh_auth.js handles login and session storage. Existing Xano NestHub group:
- GET nh_get_context #402
- POST nh_login #397
- POST nh_roster_submit #401
- GET nh_session_calendar #398
- POST nh_session_calendar_import #399
- POST nh_session_calendar_save #400
Current frontend directly calls login, context, roster submission, session calendar; import/save may be used by other workflows and must be audited before any retirement.
Shared communications existing frontend calls comm_franchise_conversation_list, comm_franchise_message_list, comm_franchise_participant_list, comm_franchise_message_send, comm_franchise_action_request_list, comm_franchise_action_request_respond. Keep in shared API group. No runtime endpoint validation performed during design.
Proposed modular production files: index.html, nh_auth.js, nh_api.js, nh_app.js, nh_styles.css, nh_dashboard.js, nh_students.js, nh_teachers.js, nh_calendar.js, nh_learning.js, nh_parent_experience.js, nh_marketing.js, nh_communications.js, nh_collections.js, nh_franchise.js. Extract existing code incrementally with regression checks. Preview uses separate files and is not production.

## Feature and data map
| Module | Views / actions | Sources | Proposed GET endpoints |
|---|---|---|---|
| Overview | tasks, upcoming dates, current students, occupancy, sales, attendance, parent experience, collections, activity | comm_action_request, notification/recipient, student, session, ad_session_calendar, ad_inquiry/journey/event, student_attendance, session_attendance, student_media/moment/badge, upload_receipt | nh_dashboard |
| School / students | search, filter session/status, profile, dates, attendance, learning, media, payments | student, parent, session, student_attendance, student_badge, student_media, student_moment, upload_receipt | nh_school_overview, nh_student_list, nh_student_detail |
| School / families | linked siblings, guardian contacts, NestHome adoption, original acquisition if joined | parent, student.parent_id, parent_user.parent_id, ad_inquiry/journey parent_id and student_id | nh_family_list, nh_family_detail |
| School / teachers | active staff, employment dates, recorded classroom contributions, usage | teacher, student_attendance.teacher_id, student_media.teacher, student_moment.user_id, session_experience.user_id, app_usage_session, ta_teacher_activity_event | nh_teacher_list, nh_teacher_detail |
| School / sessions & attendance | assigned students, capacity, planned regular/makeup/trial, actual attendance, closures, calendar/rosters | session, student.session_enrolled, ad_session_calendar/history, ad_weekly_roster_submission, session_attendance, student_attendance | nh_session_overview, nh_session_detail, nh_attendance_overview, nh_attendance_detail; reuse existing roster/calendar APIs |
| Learning | curriculum history, additional experiences, developmental categories/badges/hours | franchise.current_session/anchor, session_details, session_attendance, session_experience, student_attendance, student_badge, badge, development_category | nh_learning_overview, nh_curriculum_history, nh_session_experiences, nh_development_overview |
| Parent experience | personal media and moments, coverage, NestHome adoption, views/acknowledgments | student_media, student_moment, student_attendance, parent_user, nestparent_usage_session (verify schema and events), student_badge | nh_media_overview, nh_media_list, nh_student_moments, nh_parent_experience, nh_parent_engagement, nh_nesthome_preview (later) |
| Sales & growth | stages, inquiries, trial/visit schedule and feedback, conversions, service; spend later | ad_inquiry, ad_journey, ad_journey_event, ad_messenger_message/route, ad_parent_form_request/submission, ad_parent_confirmation, comm_action_request, student, session | nh_marketing_overview, nh_sales_pipeline, nh_inquiry_list, nh_inquiry_detail, nh_conversion_metrics, nh_trial_list, nh_service_overview; nh_advertising_performance and cost-based nh_growth_analysis deferred |
| Communications | conversations, unread, requests, completed, notifications, announcements | comm_conversation/participant/message/read_status/action_request, notification/recipient/push_subscription | existing shared APIs; verify/add unread and notification list, announcement and conversation creation endpoints when needed |
| Tuition & collections | totals, history, receipts, date filters, balances, upcoming bills | upload_receipt, student, franchise | nh_collections_overview, nh_collection_list, nh_collection_detail, nh_tuition_status, nh_collection_trends |
| My Franchise | branch profile, authorized accounts, resources, head office, settings | franchise, franchise_user, digital_file, forms_details, teacher_resource_form, comm tables, notification preferences | nh_franchise_detail, nh_franchise_documents, nh_franchise_resources, nh_account_detail; proposed POST nh_franchise_update, nh_account_password_change and notification preference changes only with confirmed authorization |

Names are proposals, consolidate/reuse if appropriate; no new Xano endpoints created. Drill-down APIs should paginate and use compact summaries rather than delivering complete datasets. All endpoints derive franchise and permitted roles from authenticated franchise_user, not from arbitrary client-provided franchise_id. Explicitly validate related record ownership; restrict child/family/receipt media, return signed URLs only to authorized users, never expose passwords/reset tokens/raw Messenger payloads/AI internal prompts. Parent preview must be separate and not alter parent views or usage. For shared messages, franchise oversight is distinct from reply participation. Do not infer authority solely from matching franchise.

## Metric definitions and open questions
- Active enrollment: active student in authorized franchise; verify how future start dates are handled. New enrollment uses enrolled_date, not record creation. Occupancy denominator sum max_students for relevant active sessions; compare assigned active students to capacity. Planned calendar counts are not actual attendance. Absence requires explicit status or complete expected attendance denominator; missing submission is separate. Historical retention cannot be accurately recovered from current is_active alone: departure date/reason and transfer history not confirmed.
- Individual attendance joins student_attendance.session_attendance_id to session_attendance; confirm actual enum/status and makeup/trial rules. Hours_applied and development_applied/processing status avoid reprocessing. Branch classroom hours are distinct from summed child hours.
- Media: exclude deleted, respect sharable for parent experience. Confirm media_group_id groups the same underlying file rather than a multi-image collection before using it to deduplicate. Student coverage denominator children actually attending in period and numerator those with eligible media; unique uploads vs student associations separate. Do not claim photo counts prove teaching quality.
- Achievements: student_badge joins badge to development_category; earned_at and is_active, verify view/ack fields current NestHome populates. Development points may reset and represent learning exposure not formal assessment.
- Parent engagement: distinct parent/family ids, not count of accounts; last_login_at alone is not full activity. Verify app_usage_session/nestparent_usage_session tracking and actual event names; parent_user currently very early rollout.
- Ads funnel: exclude merged records via merged_into_inquiry_id, avoid duplicate journeys. Use inquiry cohort anchored first_message_at, count unique qualifying stages/events and matched enrollments; period new enrollments and cohort conversion are distinct. Review enum/event_data and date/time semantics. Validate student_id/parent_id link completeness. Current Messenger route is not necessarily historical route; report only verified route events/analytics. Preserve Sales vs Service and 24h rules in Ads Journey. No duplicate pipeline or outbound follow-ups from NestHub. AI costs/turns in ai_conversation_turn, ai_conversation_memory, ai_franchise_monthly_usage primarily head office; franchise insights aggregated and access constrained.
- Tuition: upload_receipt has amount, receipt_date, processed, franchise, parent/student, paid_by, received_by, media_url. Confirm whether receipt is tuition and whether processed qualifies collection, how corrections/duplicates are handled, completeness, balance sign and existing billing behavior. Payment method not present; do not infer from paid_by or received_by. Verify payment_type usage. Unknown method remains unknown; no fabricated breakdown in live app.
- Historical dashboard snapshots: existing dashboard_snapshots holds snapshot_date/enrollment/change. frdash_metrics and frdash_session_metrics current cache candidates, not historical events; frdash_marketing_daily has report_date. Start direct indexed calculations, profile performance, then use upserted cache per branch/session and dated historical snapshot where needed. Preserve source records and label freshness. No need to populate unused expense/profit fields.
- Use Philippine local reporting dates (Asia/Manila) consistently with timestamps. Define inclusive/exclusive period boundaries and missing data behavior.

## Cleanup register (no deletions)
| Item | Status |
|---|---|
| uploader_eod | User confirmed retired; check dependencies before deletion |
| payment_type | Usage uncertain; review |
| observation_type | Other application; exclude, do not retire |
| session_enrollment | Empty; review, existing student.session_enrolled used |
| frdash_metrics, frdash_session_metrics, frdash_marketing_daily | Evaluate reuse, empty in inventory; not obsolete by assumption |
| dashboard_snapshots | 3 records in supplied inventory; verify historical task |
| frdash_metrics.today_expenses, month_expenses, profit_mtd | Outside new scope; mark unused |
| ta_teacher_activity_event | Empty in inventory; verify whether instrumentation used |
| Other apps (KUYO, AKIN, affiliate) | Out of scope; do not modify |
| APIs | Audit via Xano API groups/functions/tasks and all app callers before flagging, list dependencies and date, verify no usage, require explicit approval to delete |

## Implementation sequence
1. Review preview on desktop, tablet and phone. Agree navigation, information hierarchy, branding and scope. No production changes required.
2. Create production shell and modularize existing auth/calendar/roster/message code without behavior changes. Verify existing live login, context, calendar, roster, message and trial outcome.
3. Build nh_dashboard and School data views; validate student/session/family joins and pagination against actual branch records; connect live data and remove sample defaults from production.
4. Integrate Ads Journey pipeline, trials and service; validate merged inquiries and historical conversions.
5. Connect learning, media, moments, badges, parent usage. Test signed media URLs and branch isolation.
6. Expand shared communications/notifications with existing permissions and workflow outcomes. Keep requests and conversation messages distinct.
7. Collections after receipt/payment method rules clarified. No payroll/expenses.
8. My Franchise and resources; verify editable fields, access levels, password flow; enforce server-side authorization.
9. Add history/metrics cache if measured need; capture dated enrollment going forward; head office oversight distinct from franchise roles.
10. Phase 2 (roughly one month): Meta ad data sync, spend/reach/impressions, costs and forecast; evaluate more detailed parent engagement/preview and insights. Do not block initial rollout.

## Release checklist
- Mobile at 360/390/430 px, tablet at 768/1023 and desktop 1024/1440; responsive navigation and table/detail interactions, keyboard and focus.
- Real backend tests: success, loading, empty, unavailable, invalid auth, expired token; pagination, date ranges, time zone, distinct records, joins.
- Cross-branch negative access tests for all detail, message, media, receipts and writes; no sensitive credentials or data in public preview.
- Regression existing endpoints/actions including response errors, duplicates, roster changes, trial feedback workflow, sign-out.
- Verify dashboard sums against Xano sample branch, explicit difference between unavailable and zero, no fake live values.
- Track unresolved questions per endpoint and mark cleanup candidates; delete nothing until approved.
- Use Sol High through layout review; lower reasoning for routine API construction; escalate only for difficult integration.

## V1 integration milestone
V1 is now promoted to the original root NestHub application directly, at the owner's request because the previous app is not being used. Root index.html, nh_app.js, nh_shell.js, nh_shell.css implement the responsive shell, reusing existing nh_auth.js and existing calendar/roster, shared communication and assigned trial outcome APIs. Dashboard requests use the existing action request list. Unconnected metrics are marked unavailable; no sample figures in the authenticated app. The /v1/ path redirects to the main application; its old source files are retained for later cleanup, and the illustrative /preview/ remains for design reference. Static syntax and legacy DOM references checked; authenticated regression tests remain pending. Next: nh_dashboard contract and live metrics. All future implementation targets the root application directly.


## Confirmed authority boundary and capacity correction
- NestOffice will be a separate Head Office app, to be built after NestHub; it owns franchise creation/editing, setup of new locations, permanent session configuration and capacity, enrollment administration, and central data corrections. No permanent schedule or capacity edits through NestHub.
- NestHub gives branch-scoped oversight, read-only schedule and student reporting, and established calendar/roster submissions and communication requests. Roster and calendar reports are not permission to change permanent session definitions.
- NestGuide is the intended enrollment information entry point; Head Office retains administrative authority in NestOffice. Ads Journey enrollment links and NestHome account activation must avoid duplicate family/student records; workflow details and permissions require validation.
- Existing session records may omit valid schedules for many franchises. San Pablo is a good first branch for validation, not proof that any branch is complete. A session record represents a schedule combination (e.g. MWF 9 AM versus MW 9 AM); one-, two-, and three-day variants can overlap the same physical class. Future planned occupancy must expand schedule weekdays and count each physical weekday/time slot once. Actual attendance belongs to the actual class attended regardless of child's enrolled schedule. Keep planned enrollment occupancy separate from actual attendance and calendar trials/makeups.
- nh_dashboard is connected to the root app; the first API counts active/displayed sessions and actual active students separately. Until Head Office confirms the configuration and physical-slot calculation is corrected, show configured occupancy as provisional, not sellable availability; do not use it for Ads Journey scheduling decisions. The API still returns provisional counts. Live authentication regression pending.
- Next: read-only nh_session_overview in existing NestHub Xano group, returning all branch sessions (including hidden and inactive records), their schedule days/time and active enrolled count per schedule. No create/edit schedule endpoints in NestHub. Then continue student/family/teacher reporting. NestOffice implementation deferred; no new tables created.


## Session overview and NestHub usage tracking
- nh_session_overview created by owner and sample response validated: schedules have active/inactive and display flags; hidden active partial-week schedules are legitimate enrollment options. Root app now connects read-only School → Sessions, with active/inactive/all filters, configured maximum and active enrollment per schedule. No summing limits as physical capacity and no schedule edits.
- Owner requires NestHub usage tracking comparable to other apps. Use dedicated nh_usage_session table with the same structure as app_usage_session (no teacher_id), not a shared table. The authenticated franchise user provides identity and franchise scope. Follow existing session tracker pattern from NestHome: UUID, start/end, active/total duration, periodic checkpoints, foreground/background, device/browser/viewport, and structured events; make saves idempotent by UUID. Capture navigation/page/tab and meaningful workflow events: calendar/roster, action requests, trial feedback, communications, report views, filters and outcomes/errors. Use safe event metadata; never capture messages, child/parent information, credentials or raw inputs. Usage must be accessible to Head Office in future NestOffice reporting. The owner created nh_usage_session table and POST API with franchise_user auth. Frontend tracking is now integrated.

## NestHub analytics integration milestone
Dedicated nh_usage_session (30 fields, schema modeled on app_usage_session excluding teacher_id). The endpoint derives app, user_type, user_id and franchise_id from the authenticated user, validates session ownership and uses session_uuid to create/update checkpoints. Frontend nh_usage.js uses the existing NestHub token, 30-second checkpoint, 60-second inactivity threshold, visible-state tracking, final save on logout/pagehide, and automatic rollover before the 400-event cap. Captures page/tab, report results, session filter changes, roster submission attempts/results, inbox folders, conversation opens, message-send attempts/results, trial feedback attempts/results, and messaging API outcomes. No names, child/parent identifiers, message/notes/roster content, credentials or raw error text are recorded. No shared analytics table. Frontend syntax and mock lifecycle tests passed; authenticated endpoint insert/update through actual app still pending. Checkpoints and page-exit delivery are best effort.

## Student directory milestone
Owner created nh_student_list and validated response (student list and branch session lookup). Root app School → Students now loads the authenticated API; default active status, inactive/all, local name search, schedule and missing/inactive schedule filters, age in years/months using Manila reporting date, responsive desktop rows/mobile cards, lightweight read-only registration preview. Valid hidden active partial-week schedules are not flagged as missing. No detail API yet and no attendance, media or tuition data invented. Usage records page/report and filter/search/profile actions without student names, search terms or student identifiers. All supplied source shapes tested using synthetic fixture data; no real child records committed. Authenticated browser confirmation pending. User verified nh_usage_session record creation and correct franchise_user linkage.
