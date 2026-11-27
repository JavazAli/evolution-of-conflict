-- Evolution of Conflict: isolated application schema. No student accounts or public SQL access.
CREATE SCHEMA IF NOT EXISTS conflict;
REVOKE ALL ON SCHEMA conflict FROM PUBLIC;
CREATE TABLE IF NOT EXISTS conflict.sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 100),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','locked')), created_at timestamptz NOT NULL DEFAULT now(),
 locked_at timestamptz, snapshot_id uuid, test_only boolean NOT NULL DEFAULT false, started boolean NOT NULL DEFAULT false,
 registered_count integer NOT NULL DEFAULT 0 CHECK(registered_count BETWEEN 0 AND 100)
);
CREATE TABLE IF NOT EXISTS conflict.participants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES conflict.sessions(id),
 display_name text NOT NULL CHECK(char_length(display_name) BETWEEN 1 AND 24),
 character_id text NOT NULL CHECK(character_id IN ('hawk','dove','tft','grim','random','anti','turn')),
 browser_hash text NOT NULL CHECK(length(browser_hash)=64), idempotency_hash text NOT NULL CHECK(length(idempotency_hash)=64),
 registered_at timestamptz NOT NULL DEFAULT now(), receipt_id uuid NOT NULL DEFAULT gen_random_uuid(),
 full_name text NOT NULL CHECK(char_length(full_name) BETWEEN 3 AND 80), student_id text NOT NULL CHECK(student_id ~ '^[0-9]{9}$'),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','removed')),
 UNIQUE(session_id,idempotency_hash)
);
CREATE UNIQUE INDEX IF NOT EXISTS participant_one_active_browser ON conflict.participants(session_id,browser_hash) WHERE status='active';
CREATE INDEX IF NOT EXISTS participants_session ON conflict.participants(session_id,registered_at,id);
CREATE TABLE IF NOT EXISTS conflict.snapshots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES conflict.sessions(id),
 created_at timestamptz NOT NULL DEFAULT now(), participants jsonb NOT NULL CHECK(jsonb_typeof(participants)='array')
);
CREATE TABLE IF NOT EXISTS conflict.runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES conflict.sessions(id),
 snapshot_id uuid NOT NULL REFERENCES conflict.snapshots(id), random_seed text NOT NULL,
 configuration jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL,
 UNIQUE(session_id,snapshot_id,random_seed,configuration)
);
CREATE TABLE IF NOT EXISTS conflict.results (
 version_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES conflict.sessions(id),
 run_id uuid NOT NULL REFERENCES conflict.runs(id), payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS results_latest ON conflict.results(session_id,created_at DESC,version_id DESC);
CREATE TABLE IF NOT EXISTS conflict.audit (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), action text NOT NULL,session_id uuid,subject uuid);
CREATE TABLE IF NOT EXISTS conflict.login_failures (window_key bigint PRIMARY KEY,failures integer NOT NULL DEFAULT 0);

CREATE OR REPLACE FUNCTION conflict.ok(data jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$ SELECT jsonb_build_object('ok',true,'data',data) $$;
CREATE OR REPLACE FUNCTION conflict.failure(code text,message text,retryable boolean DEFAULT false) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$ SELECT jsonb_build_object('ok',false,'code',code,'message',message,'retryable',retryable) $$;
CREATE OR REPLACE FUNCTION conflict.receipt(p conflict.participants) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('id',p.id,'name',p.display_name,'strategy',p.character_id,'registeredAt',p.registered_at,'receipt',p.receipt_id)
$$;
CREATE OR REPLACE FUNCTION conflict.public_session(p conflict.sessions) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('id',p.id,'name',p.name,'status',p.status,'testOnly',p.test_only)
$$;
CREATE OR REPLACE FUNCTION conflict.get_session(sid uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT COALESCE((SELECT conflict.ok(conflict.public_session(s)) FROM conflict.sessions s WHERE id=sid),conflict.failure('SESSION','جلسه پیدا نشد.'))
$$;
CREATE OR REPLACE FUNCTION conflict.register(sid uuid,bh text,ik text,nickname text,strategy text,real_name text,student_number text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE s conflict.sessions; p conflict.participants;
BEGIN
 PERFORM set_config('lock_timeout','200ms',true);
 -- Cheap replay read first. A receipt is always an authoritative committed participant row.
 SELECT * INTO p FROM conflict.participants WHERE session_id=sid AND idempotency_hash=ik;
 IF FOUND THEN
  IF p.browser_hash<>bh THEN RETURN conflict.failure('CONFLICT','درخواست ثبت نامعتبر است.'); END IF;
  IF p.status<>'active' THEN RETURN conflict.failure('RESET','ثبت‌نام بازنشانی شده؛ دوباره انتخاب کن.'); END IF;
  RETURN conflict.ok(conflict.receipt(p));
 END IF;
 -- A brief per-session PostgreSQL row lock makes capacity, close and snapshot one transaction.
 -- There are no external requests or spreadsheet operations while this lock is held.
 SELECT * INTO s FROM conflict.sessions WHERE id=sid FOR UPDATE;
 IF NOT FOUND THEN RETURN conflict.failure('SESSION','جلسه پیدا نشد.'); END IF;
 -- Recheck after the lock: an identical concurrent request may have committed while we waited.
 SELECT * INTO p FROM conflict.participants WHERE session_id=sid AND idempotency_hash=ik;
 IF FOUND THEN
  IF p.browser_hash<>bh THEN RETURN conflict.failure('CONFLICT','درخواست ثبت نامعتبر است.'); END IF;
  IF p.status<>'active' THEN RETURN conflict.failure('RESET','ثبت‌نام بازنشانی شده؛ دوباره انتخاب کن.'); END IF;
  RETURN conflict.ok(conflict.receipt(p));
 END IF;
 SELECT * INTO p FROM conflict.participants WHERE session_id=sid AND browser_hash=bh AND status='active';
 IF FOUND THEN RETURN conflict.ok(conflict.receipt(p)); END IF;
 IF s.status<>'open' THEN RETURN conflict.failure('LOCKED','ثبت‌نام بسته شده است.'); END IF;
 IF s.registered_count>=100 THEN RETURN conflict.failure('CAPACITY','ظرفیت این جلسه تکمیل شده.'); END IF;
 IF nickname IS NULL OR char_length(btrim(nickname)) NOT BETWEEN 1 AND 24 OR nickname ~ '[<>[:cntrl:]]'
  OR strategy NOT IN ('hawk','dove','tft','grim','random','anti','turn') OR strategy IS NULL
  OR real_name IS NULL OR char_length(real_name) NOT BETWEEN 3 AND 80 OR real_name !~ '[^[:space:]][[:space:]]+[^[:space:]]' OR real_name ~ '[<>[:cntrl:]]'
  OR student_number IS NULL OR student_number !~ '^[0-9]{9}$' OR bh IS NULL OR bh !~ '^[0-9a-f]{64}$' OR ik IS NULL OR ik !~ '^[0-9a-f]{64}$'
 THEN RETURN conflict.failure('VALIDATION','نام و نام خانوادگی و شمارهٔ دانشجویی ۹ رقمی لازم است.'); END IF;
 INSERT INTO conflict.participants(session_id,display_name,character_id,browser_hash,idempotency_hash,full_name,student_id)
 VALUES(sid,btrim(nickname),strategy,bh,ik,btrim(real_name),student_number) RETURNING * INTO p;
 UPDATE conflict.sessions SET registered_count=registered_count+1 WHERE id=sid;
 RETURN conflict.ok(conflict.receipt(p));
END $$;
CREATE OR REPLACE FUNCTION conflict.recover(sid uuid,bh text) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT conflict.ok(COALESCE((SELECT conflict.receipt(p) FROM conflict.participants p WHERE session_id=sid AND browser_hash=bh AND status='active'),'null'::jsonb))
$$;
CREATE OR REPLACE FUNCTION conflict.create_session(title text,is_test boolean DEFAULT false,requested_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE s conflict.sessions;
BEGIN
 IF title IS NULL OR char_length(btrim(title)) NOT BETWEEN 1 AND 100 OR title ~ '[<>[:cntrl:]]' THEN RETURN conflict.failure('VALIDATION','نام جلسه نامعتبر است.'); END IF;
 INSERT INTO conflict.sessions(id,name,test_only) VALUES(COALESCE(requested_id,gen_random_uuid()),btrim(title),is_test) RETURNING * INTO s;
 INSERT INTO conflict.audit(action,session_id) VALUES('createSession',s.id);
 RETURN conflict.ok(conflict.public_session(s));
END $$;
CREATE OR REPLACE FUNCTION conflict.get_participants(sid uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT COALESCE((SELECT conflict.ok(conflict.public_session(s)||jsonb_build_object('participants',COALESCE((SELECT jsonb_agg(conflict.receipt(p)||jsonb_build_object('fullName',p.full_name,'studentId',p.student_id) ORDER BY p.registered_at,p.id) FROM conflict.participants p WHERE session_id=sid AND p.status='active'),'[]'::jsonb))) FROM conflict.sessions s WHERE s.id=sid),conflict.failure('SESSION','جلسه پیدا نشد.'))
$$;
CREATE OR REPLACE FUNCTION conflict.remove_participant(sid uuid,pid uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE s conflict.sessions; affected integer;
BEGIN
 PERFORM set_config('lock_timeout','200ms',true);
 SELECT * INTO s FROM conflict.sessions WHERE id=sid FOR UPDATE;
 IF NOT FOUND THEN RETURN conflict.failure('SESSION','جلسه پیدا نشد.'); END IF;
 IF s.status<>'open' THEN RETURN conflict.failure('LOCKED','لابی باید باز باشد.'); END IF;
 UPDATE conflict.participants SET status='removed' WHERE session_id=sid AND id=pid AND status='active';
 GET DIAGNOSTICS affected=ROW_COUNT;
 IF affected=0 THEN RETURN conflict.failure('NOT_FOUND','شرکت‌کننده پیدا نشد.'); END IF;
 UPDATE conflict.sessions SET registered_count=registered_count-1 WHERE id=sid;
 INSERT INTO conflict.audit(action,session_id,subject) VALUES('remove',sid,pid);
 RETURN conflict.ok('true'::jsonb);
END $$;
CREATE OR REPLACE FUNCTION conflict.lock_lobby(sid uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE s conflict.sessions; snap conflict.snapshots; population jsonb;
BEGIN
 PERFORM set_config('lock_timeout','200ms',true);
 SELECT * INTO s FROM conflict.sessions WHERE id=sid FOR UPDATE;
 IF NOT FOUND THEN RETURN conflict.failure('SESSION','جلسه پیدا نشد.'); END IF;
 IF s.snapshot_id IS NOT NULL THEN SELECT * INTO snap FROM conflict.snapshots WHERE id=s.snapshot_id; RETURN conflict.ok(jsonb_build_object('id',snap.id,'participants',snap.participants)); END IF;
 IF s.status<>'open' THEN RETURN conflict.failure('LOCKED','لابی بسته است.'); END IF;
 IF s.registered_count<2 THEN RETURN conflict.failure('VALIDATION','حداقل دو شرکت‌کننده لازم است.'); END IF;
 SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,'strategy',p.character_id) ORDER BY p.registered_at,p.id) INTO population FROM conflict.participants p WHERE p.session_id=sid AND p.status='active';
 INSERT INTO conflict.snapshots(session_id,participants) VALUES(sid,population) RETURNING * INTO snap;
 UPDATE conflict.sessions SET status='locked',locked_at=now(),snapshot_id=snap.id WHERE id=sid;
 INSERT INTO conflict.audit(action,session_id,subject) VALUES('lock',sid,snap.id);
 RETURN conflict.ok(jsonb_build_object('id',snap.id,'participants',snap.participants));
END $$;
CREATE OR REPLACE FUNCTION conflict.reopen_lobby(sid uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE s conflict.sessions;
BEGIN
 PERFORM set_config('lock_timeout','200ms',true);
 SELECT * INTO s FROM conflict.sessions WHERE id=sid FOR UPDATE;
 IF NOT FOUND THEN RETURN conflict.failure('SESSION','جلسه پیدا نشد.'); END IF;
 IF s.started THEN RETURN conflict.failure('STARTED','بعد از شروع بازی، جلسهٔ جدید بسازید.'); END IF;
 UPDATE conflict.sessions SET status='open',locked_at=NULL,snapshot_id=NULL WHERE id=sid RETURNING * INTO s;
 INSERT INTO conflict.audit(action,session_id) VALUES('reopen',sid);
 RETURN conflict.ok(conflict.public_session(s));
END $$;
CREATE OR REPLACE FUNCTION conflict.publish_result(sid uuid,clean jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE s conflict.sessions; run_id uuid; result_id uuid;
BEGIN
 PERFORM set_config('lock_timeout','200ms',true);
 SELECT * INTO s FROM conflict.sessions WHERE id=sid FOR UPDATE;
 IF NOT FOUND THEN RETURN conflict.failure('SESSION','جلسه پیدا نشد.'); END IF;
 IF s.status<>'locked' OR s.snapshot_id IS NULL THEN RETURN conflict.failure('LOCKED','ابتدا ثبت‌نام را ببندید.'); END IF;
 IF clean->>'snapshotId' IS DISTINCT FROM s.snapshot_id::text THEN RETURN conflict.failure('SNAPSHOT','Snapshot mismatch.'); END IF;
 IF octet_length(clean::text)>350000 THEN RETURN conflict.failure('SIZE','نتیجه بیش از حد بزرگ است.'); END IF;
 INSERT INTO conflict.runs(session_id,snapshot_id,random_seed,configuration,status)
 VALUES(sid,s.snapshot_id,clean->>'seed',clean->'config',CASE WHEN clean->'champions'='null'::jsonb THEN 'running' ELSE 'championship_complete' END)
 ON CONFLICT(session_id,snapshot_id,random_seed,configuration) DO UPDATE SET status=EXCLUDED.status RETURNING id INTO run_id;
 INSERT INTO conflict.results(session_id,run_id,payload) VALUES(sid,run_id,clean) RETURNING version_id INTO result_id;
 UPDATE conflict.sessions SET started=true WHERE id=sid;
 RETURN conflict.ok(jsonb_build_object('version',result_id));
END $$;
CREATE OR REPLACE FUNCTION conflict.get_results(sid uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT conflict.ok(COALESCE((SELECT payload FROM conflict.results WHERE session_id=sid ORDER BY created_at DESC,version_id DESC LIMIT 1),'null'::jsonb))
$$;
CREATE OR REPLACE FUNCTION conflict.login_attempt(valid boolean,bucket bigint) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE failures_so_far integer;
BEGIN
 PERFORM set_config('lock_timeout','200ms',true);
 INSERT INTO conflict.login_failures(window_key,failures) VALUES(bucket,0) ON CONFLICT DO NOTHING;
 SELECT failures INTO failures_so_far FROM conflict.login_failures WHERE window_key=bucket FOR UPDATE;
 IF failures_so_far>=12 THEN RETURN conflict.failure('BUSY','ورود موقتاً محدود شده؛ چند دقیقه بعد تلاش کنید.',true); END IF;
 IF NOT valid THEN UPDATE conflict.login_failures SET failures=failures+1 WHERE window_key=bucket; END IF;
 DELETE FROM conflict.login_failures WHERE window_key<bucket-2;
 RETURN conflict.ok('true'::jsonb);
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA conflict FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA conflict FROM PUBLIC;
-- Preserve the classroom URL; synthetic Google load-test sessions are intentionally not imported.
INSERT INTO conflict.sessions(id,name) VALUES('d5b1c159-9d0c-4898-89c2-12dbf928a20f','تکامل تعارض — جلسهٔ کلاس') ON CONFLICT(id) DO NOTHING;
