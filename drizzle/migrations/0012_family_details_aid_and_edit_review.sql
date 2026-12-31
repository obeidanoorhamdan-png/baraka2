ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS martyr_date date;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS martyr_death_cause text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS injury_type text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS injury_cause text;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS injury_type text;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS injury_cause text;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS marital_status public.marital_status;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS marital_status_other text;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS id_card_url text;

ALTER TABLE public.applications ALTER COLUMN current_camp SET DEFAULT 'بركة 2';
UPDATE public.applications SET current_camp = 'بركة 2' WHERE current_camp IS DISTINCT FROM 'بركة 2';
UPDATE public.camp_roster SET camp = 'بركة 2' WHERE camp IS DISTINCT FROM 'بركة 2';

CREATE OR REPLACE FUNCTION public.enforce_baraka2_camp()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.current_camp := 'بركة 2';
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_enforce_baraka2_camp ON public.applications;
CREATE TRIGGER trg_enforce_baraka2_camp
BEFORE INSERT OR UPDATE ON public.applications
FOR EACH ROW EXECUTE FUNCTION public.enforce_baraka2_camp();

CREATE OR REPLACE FUNCTION public.enforce_baraka2_roster_camp()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.camp := 'بركة 2';
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_enforce_baraka2_roster_camp ON public.camp_roster;
CREATE TRIGGER trg_enforce_baraka2_roster_camp
BEFORE INSERT OR UPDATE ON public.camp_roster
FOR EACH ROW EXECUTE FUNCTION public.enforce_baraka2_roster_camp();

CREATE OR REPLACE FUNCTION public.validate_profile_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.national_id <> '2026' AND (NEW.national_id IS NULL OR NEW.national_id !~ '^[0-9]{9}$') THEN
    RAISE EXCEPTION 'رقم الهوية يجب أن يكون 9 أرقام بالضبط';
  END IF;
  IF NEW.birth_date IS NULL OR NEW.birth_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'تاريخ الميلاد لا يمكن أن يكون في المستقبل';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_validate_profile_identity ON public.profiles;
CREATE TRIGGER trg_validate_profile_identity
BEFORE INSERT OR UPDATE OF national_id, birth_date ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_profile_identity();

CREATE OR REPLACE FUNCTION public.validate_member_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.national_id IS NULL OR NEW.national_id !~ '^[0-9]{9}$' THEN
    RAISE EXCEPTION 'رقم الهوية إجباري لكل فرد ويجب أن يكون 9 أرقام بالضبط';
  END IF;
  IF NEW.birth_date IS NULL OR NEW.birth_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'تاريخ الميلاد لا يمكن أن يكون في المستقبل';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_validate_member_identity ON public.family_members;
CREATE TRIGGER trg_validate_member_identity
BEFORE INSERT OR UPDATE OF national_id, birth_date ON public.family_members
FOR EACH ROW EXECUTE FUNCTION public.validate_member_identity();

CREATE TABLE public.aid_distributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  aid_type text NOT NULL,
  aid_date date NOT NULL DEFAULT CURRENT_DATE,
  description text,
  donor text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.aid_distributions TO authenticated;
GRANT ALL ON public.aid_distributions TO service_role;
ALTER TABLE public.aid_distributions ENABLE ROW LEVEL SECURITY;
CREATE INDEX aid_distributions_application_id_idx ON public.aid_distributions(application_id, aid_date DESC);
CREATE INDEX aid_distributions_aid_date_idx ON public.aid_distributions(aid_date DESC);
CREATE POLICY "Family and admin read aid" ON public.aid_distributions FOR SELECT TO authenticated
USING (
  public.is_admin_tier((select auth.uid()))
  OR EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = (select auth.uid()))
);
CREATE POLICY "Reviewers insert aid" ON public.aid_distributions FOR INSERT TO authenticated
WITH CHECK (public.can_review((select auth.uid())));
CREATE POLICY "Reviewers update aid" ON public.aid_distributions FOR UPDATE TO authenticated
USING (public.can_review((select auth.uid()))) WITH CHECK (public.can_review((select auth.uid())));
CREATE POLICY "Reviewers delete aid" ON public.aid_distributions FOR DELETE TO authenticated
USING (public.can_review((select auth.uid())));

DROP POLICY IF EXISTS "owner inserts own edits" ON public.pending_edits;
CREATE POLICY "owner inserts own edits" ON public.pending_edits FOR INSERT TO authenticated
WITH CHECK (
  user_id = (select auth.uid())
  AND EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.user_id = (select auth.uid()))
);

CREATE OR REPLACE FUNCTION public.admin_update_head_injury(_user_id uuid, _patch jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_review(auth.uid()) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  UPDATE public.profiles p SET
    injury_report_url = CASE WHEN _patch ? 'injury_report_url' THEN NULLIF(_patch->>'injury_report_url','') ELSE p.injury_report_url END,
    injury_location = CASE WHEN _patch ? 'injury_location' THEN NULLIF(_patch->>'injury_location','') ELSE p.injury_location END,
    injury_severity = CASE WHEN _patch ? 'injury_severity' THEN NULLIF(_patch->>'injury_severity','') ELSE p.injury_severity END,
    injury_type = CASE WHEN _patch ? 'injury_type' THEN NULLIF(_patch->>'injury_type','') ELSE p.injury_type END,
    injury_cause = CASE WHEN _patch ? 'injury_cause' THEN NULLIF(_patch->>'injury_cause','') ELSE p.injury_cause END,
    needs_treatment = CASE WHEN _patch ? 'needs_treatment' THEN (_patch->>'needs_treatment')::boolean ELSE p.needs_treatment END,
    treatment_supplies = CASE WHEN _patch ? 'treatment_supplies' THEN NULLIF(_patch->>'treatment_supplies','') ELSE p.treatment_supplies END,
    updated_at = now()
  WHERE p.id = _user_id;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_pending_edit(_edit_id uuid, _notes text DEFAULT NULL::text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  e public.pending_edits%ROWTYPE;
  k text;
  v jsonb;
  allowed text[] := '{}';
  sets_sql text := '';
  cols_sql text := '';
  vals_sql text := '';
BEGIN
  IF NOT public.can_review(auth.uid()) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  SELECT * INTO e FROM public.pending_edits WHERE id = _edit_id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  IF e.target_kind = 'application' THEN
    allowed := ARRAY['original_residence','original_landmark','current_camp','current_landmark','family_size','has_martyr','martyr_name','martyr_relationship','martyr_date','martyr_death_cause','martyr_death_certificate_url','is_female_breadwinner','prev_housing_status','current_governorate','current_housing_type'];
  ELSIF e.target_kind = 'profile' THEN
    allowed := ARRAY['full_name','national_id','phone','alt_phone','birth_date','gender','marital_status','marital_status_other','chronic_diseases','health_notes','work_status','is_war_injured','injury_report_url','injury_location','injury_severity','injury_type','injury_cause','needs_treatment','treatment_supplies','is_special_needs','special_needs_report_url','chronic_disease_report_url','id_card_url','is_university_student','university_major','university_name','university_year'];
  ELSIF e.target_kind IN ('family_member','family_member_insert') THEN
    allowed := ARRAY['full_name','national_id','birth_date','gender','relationship','relationship_other','is_war_injured','injury_report_url','injury_location','injury_severity','injury_type','injury_cause','needs_treatment','treatment_supplies','chronic_diseases','chronic_disease_report_url','health_notes','is_pregnant','is_breastfeeding','pregnancy_report_url','is_special_needs','special_needs_report_url','birth_certificate_url','id_card_url','is_university_student','university_major','university_name','university_year','marital_status','marital_status_other'];
  ELSIF e.target_kind <> 'family_member_delete' THEN
    RAISE EXCEPTION 'نوع التعديل غير مدعوم';
  END IF;

  IF e.target_kind = 'family_member_delete' THEN
    DELETE FROM public.family_members WHERE id = e.target_id AND application_id = e.application_id;
  ELSIF e.target_kind = 'family_member_insert' THEN
    FOR k, v IN SELECT * FROM jsonb_each(e.changes) LOOP
      IF k = ANY(allowed) THEN
        cols_sql := cols_sql || format('%I, ', k);
        vals_sql := vals_sql || format('%L, ', v->>'new');
      END IF;
    END LOOP;
    IF cols_sql = '' THEN RAISE EXCEPTION 'لا توجد بيانات صالحة لإضافة الفرد'; END IF;
    EXECUTE format('INSERT INTO public.family_members (application_id, %s) VALUES ($1, %s)', rtrim(cols_sql, ', '), rtrim(vals_sql, ', ')) USING e.application_id;
  ELSE
    FOR k, v IN SELECT * FROM jsonb_each(e.changes) LOOP
      IF k = ANY(allowed) THEN sets_sql := sets_sql || format('%I = %L, ', k, v->>'new'); END IF;
    END LOOP;
    sets_sql := rtrim(sets_sql, ', ');
    IF sets_sql <> '' THEN
      IF e.target_kind = 'application' THEN
        EXECUTE format('UPDATE public.applications SET %s WHERE id = $1', sets_sql) USING e.application_id;
      ELSIF e.target_kind = 'profile' THEN
        EXECUTE format('UPDATE public.profiles SET %s WHERE id = $1', sets_sql) USING e.user_id;
      ELSE
        EXECUTE format('UPDATE public.family_members SET %s WHERE id = $1 AND application_id = $2', sets_sql) USING e.target_id, e.application_id;
      END IF;
    END IF;
  END IF;

  IF e.target_kind IN ('family_member','family_member_insert','family_member_delete') THEN
    UPDATE public.applications a SET
      family_size = GREATEST(1, (SELECT count(*) FROM public.family_members fm WHERE fm.application_id = a.id AND NOT fm.is_head) + 1),
      updated_at = now()
    WHERE a.id = e.application_id;
  END IF;

  UPDATE public.pending_edits SET status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), reviewer_notes = _notes WHERE id = _edit_id;
  INSERT INTO public.notifications(user_id,title,body,link,kind) VALUES
    (e.user_id,'تم قبول طلب التعديل','اعتمدت الإدارة التعديل الذي أرسلته وتم تحديث بيانات الأسرة.','/dashboard','success');
  PERFORM public.log_admin_action('approve_edit', e.target_kind, COALESCE(e.target_id::text,e.application_id::text), NULL, e.changes);
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_pending_edit(_edit_id uuid, _notes text DEFAULT NULL::text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e public.pending_edits%ROWTYPE;
BEGIN
  IF NOT public.can_review(auth.uid()) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  UPDATE public.pending_edits SET status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), reviewer_notes = _notes
  WHERE id = _edit_id AND status = 'pending' RETURNING * INTO e;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.notifications(user_id,title,body,link,kind) VALUES
    (e.user_id,'تم رفض طلب التعديل',COALESCE('سبب الرفض: ' || _notes,'رفضت الإدارة طلب التعديل. يمكنك مراجعة البيانات وإرسال طلب جديد.'),'/dashboard','warning');
  PERFORM public.log_admin_action('reject_edit', e.target_kind, COALESCE(e.target_id::text,e.application_id::text), NULL, jsonb_build_object('notes',_notes));
  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_pending_edit(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_pending_edit(uuid,text) TO authenticated;