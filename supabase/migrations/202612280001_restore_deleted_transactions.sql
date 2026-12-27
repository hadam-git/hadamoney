-- Hadamoney: restore deleted transactions
-- Run this migration in Supabase SQL Editor before using the restore button.

ALTER TABLE public.deleted_log
  ADD COLUMN IF NOT EXISTS restored_at timestamptz;

CREATE OR REPLACE FUNCTION public.restore_transaction(p_deleted_id bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted public.deleted_log%ROWTYPE;
BEGIN
  IF auth.uid() IS DISTINCT FROM '133fb13e-b5c2-410e-aa25-1582fe7058c8'::uuid THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  SELECT *
    INTO v_deleted
    FROM public.deleted_log
   WHERE id = p_deleted_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'deleted record not found';
  END IF;

  IF v_deleted.restored_at IS NOT NULL THEN
    RAISE EXCEPTION 'already restored';
  END IF;

  INSERT INTO public.transactions
    (type, date, amount, name, memo, image_path, created_at)
  VALUES
    (
      v_deleted.type,
      v_deleted.date,
      v_deleted.amount,
      v_deleted.name,
      v_deleted.memo,
      v_deleted.image_path,
      v_deleted.original_created_at
    );

  UPDATE public.deleted_log
     SET restored_at = now()
   WHERE id = p_deleted_id;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_transaction(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.restore_transaction(bigint) FROM anon;
GRANT EXECUTE ON FUNCTION public.restore_transaction(bigint) TO authenticated;
