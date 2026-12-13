import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Field } from '@strapi/design-system';
import { useField, useStrapiApp } from '@strapi/strapi/admin';
import { useTheme } from 'styled-components';
import { Jodit } from 'jodit';
import 'jodit/esm/plugins/all.js';
import 'jodit/es2021/jodit.min.css';
import './editor.css';

const buttons = [
  'paragraph', 'bold', 'italic', 'underline', 'strikethrough', 'superscript', 'subscript',
  'eraser', 'font', 'fontsize', 'brush', '|', 'align', 'ul', 'ol', 'outdent', 'indent', 'link', 'library', 'table', 'hr',
  'symbols', '|', 'undo', 'redo', 'find', 'fullsize', 'source',
];

function insertAsset(editor, asset) {
  if (!asset.mime.startsWith('image/')) {
    const link = editor.create.element('a');
    link.href = new URL(asset.url, window.location.origin).href;
    link.download = asset.name;
    link.textContent = asset.alternativeText || asset.name;
    editor.s.insertNode(link);
    return;
  }
  const image = editor.create.element('img');
  image.setAttribute('src', asset.url);
  image.alt = asset.alternativeText || '';
  if (!asset.caption) {
    editor.s.insertNode(image);
    return;
  }
  const figure = editor.create.element('figure');
  figure.className = 'image';
  const caption = editor.create.element('figcaption');
  caption.textContent = asset.caption;
  figure.append(image, caption);
  editor.s.insertNode(figure);
}

export default forwardRef(function RichTextInput({ name, label, hint, required, disabled }, ref) {
  const { value, onChange, error } = useField(name);
  const MediaLibrary = useStrapiApp('RichTextInput', state => state.components['media-library']);
  const [choosing, setChoosing] = useState(false);
  const textarea = useRef(null);
  const instance = useRef(null);
  const onFieldChange = useRef(onChange);
  onFieldChange.current = onChange;
  const lastValue = useRef(value ?? '');
  const theme = useTheme();
  const dark = theme.colorScheme ? theme.colorScheme === 'dark' : theme.colors.neutral0 !== '#ffffff';
  useImperativeHandle(ref, () => ({ focus: () => instance.current?.s.focus() }), []);

  useEffect(() => {
    // Give Jodit the initial HTML before it builds its undo history and empty paragraph.
    textarea.current.value = lastValue.current;
    const editor = Jodit.make(textarea.current, {
      theme: dark ? 'dark' : 'default',
      minHeight: 350,
      height: 480,
      toolbarAdaptive: false,
      toolbarSticky: false,
      buttons,
      controls: {
        paragraph: {
          list: {
            p: 'Paragraph', h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3',
            h4: 'Heading 4', h5: 'Heading 5', h6: 'Heading 6', blockquote: 'Quote', pre: 'Code',
          },
        },
        library: {
          icon: 'image',
          tooltip: 'Insert from Media Library',
          exec(jodit) {
            jodit.s.save();
            setChoosing(true);
          },
        },
      },
      // Keep source mode local. The optional Ace editor and formatter load from a CDN.
      sourceEditor: 'area',
      beautifyHTML: false,
      // The automatic spacer can prepend a blank line when typing immediately
      // after ArrowLeft, which returns the caret to its previous offset.
      addNewLine: false,
      cleanHTML: { collapseEmptyValueToEmptyString: true },
      enableDragAndDropFileToEditor: false,
      disablePlugins: ['video', 'media', 'ai-assistant', 'speech-recognize'],
      imageCaption: { wrapper: { tag: 'figure', className: 'image' } },
      readonly: Boolean(disabled),
    });
    instance.current = editor;
    editor.editor.setAttribute('aria-label', label || name);
    const changed = html => {
      if (disabled || html === lastValue.current) return;
      lastValue.current = html;
      onFieldChange.current(name, html);
    };
    editor.e.on('change', changed);
    return () => {
      instance.current = null;
      editor.e.off('change', changed);
      editor.destruct();
    };
  }, [name, label, dark, disabled]);

  useEffect(() => {
    const editor = instance.current;
    // Only reset the editor on an external change (for example, discarding a draft).
    // Writing the HTML back after each keystroke would move the caret during composition.
    const next = value ?? '';
    if (!editor || next === lastValue.current) return;
    lastValue.current = next;
    editor.value = next;
  }, [value]);

  function closeLibrary(assets = []) {
    setChoosing(false);
    const editor = instance.current;
    if (!editor || disabled) return;
    editor.s.focus();
    editor.s.restore();
    for (const asset of assets) insertAsset(editor, asset);
    editor.synchronizeValues();
  }

  return (
    <Field.Root name={name} id={name} required={required} error={error} hint={hint}>
      <Field.Label>{label || name}</Field.Label>
      <div className="devotional-editor">
        <textarea id={name} ref={textarea} disabled={disabled} />
      </div>
      <Field.Hint />
      <Field.Error />
      {choosing && (
        <MediaLibrary
          allowedTypes={['images', 'files']}
          onClose={() => closeLibrary()}
          onSelectAssets={closeLibrary}
        />
      )}
    </Field.Root>
  );
});
