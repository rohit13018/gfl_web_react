import { forwardRef, useCallback, useImperativeHandle, useState } from 'react'
import PropTypes from 'prop-types'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import InputAdornment from '@mui/material/InputAdornment'
import IconButton from '@mui/material/IconButton'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import NumberField from './NumberField'
import { theme } from '../../../styles/theme'

const checkboxIcon = <CheckBoxOutlineBlankIcon fontSize="small" />
const checkboxCheckedIcon = <CheckBoxIcon fontSize="small" />

const isEmpty = (value) => {
  if (value === undefined || value === null) return true
  if (Array.isArray(value)) return value.length === 0
  return String(value).trim() === ''
}

const leftAlignInput = { style: { textAlign: 'left' } }
const whiteFieldSx = {
  '& .MuiInputBase-root': { backgroundColor: theme.colors.surface },
  '& input:-webkit-autofill, & input:-webkit-autofill:hover, & input:-webkit-autofill:focus, & input:-webkit-autofill:active':
    {
      WebkitBoxShadow: `0 0 0 1000px ${theme.colors.surface} inset`,
      WebkitTextFillColor: theme.colors.text,
      caretColor: theme.colors.text,
    },
}
const leftAlignSelectSx = {
  '& .MuiSelect-select': { textAlign: 'left' },
  ...whiteFieldSx,
}
// Light grey divider between options in every dropdown list.
const optionSeparator = '1px solid #eeeeee'
const selectMenuProps = {
  slotProps: {
    list: { sx: { '& .MuiMenuItem-root:not(:last-of-type)': { borderBottom: optionSeparator } } },
  },
}
// Multi-select values show as one comma-separated line (truncated) instead of chips.
const singleLineInputRootSx = {
  '& .MuiAutocomplete-inputRoot': { flexWrap: 'nowrap' },
}
// Matches the input ::placeholder size set in the MUI theme.
const selectPlaceholderSx = { fontSize: 13 }
const selectedTextSx = {
  minWidth: 0,
  pl: '5px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

const PATTERNS = {
  email: {
    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    message: 'Enter a valid email address',
  },
  phone: {
    value: /^\+?[0-9]{7,15}$/,
    message: 'Enter a valid phone number',
  },
  username: {
    value: /^[a-zA-Z0-9_]{3,20}$/,
    message: '3-20 characters: letters, numbers, underscores only',
  },
  password: {
    value: /^(?=.*[A-Z])(?=.*\d).{8,}$/,
    message: 'Min 8 characters, with 1 uppercase letter and 1 number',
  },
}

const runValidation = (value, type, required, min, max, numberField, validatePattern) => {
  if (required && isEmpty(value)) return 'This field is required'
  if (!isEmpty(value)) {
    if (numberField) {
      const num = Number(value)
      if (min !== undefined && num < min) return `Must be at least ${min}`
      if (max !== undefined && num > max) return `Must be at most ${max}`
    }
    const pattern = validatePattern ? PATTERNS[type] : undefined
    if (pattern && !pattern.value.test(value)) return pattern.message
  }
  return ''
}

const isAllOption = (option) => String(option?.value ?? '').trim().toLowerCase() === 'all'

// Multi-select "All" handling: a backend-provided "All" option acts as select-everything.
// Picking it selects every option, clearing it clears everything, and unpicking any other
// option drops it. A value holding only "All" (e.g. a saved record) shows every option selected.
const expandAll = (value, options) =>
  value.some(isAllOption) && options.some(isAllOption) ? options : value

const resolveAllSelection = (prev, next, options) => {
  const allOption = options.find(isAllOption)
  if (!allOption) return next

  const wasAll = prev.some(isAllOption)
  const isAll = next.some(isAllOption)
  const others = options.filter((option) => !isAllOption(option))

  if (isAll && !wasAll) return options
  if (!isAll && wasAll) return []
  const selectedOthers = next.filter((option) => !isAllOption(option))
  if (selectedOthers.length === others.length && others.length) return options
  return selectedOthers
}

const Validator = forwardRef(function Validator(
  {
    type = 'text',
    select = false,
    autocomplete = false,
    numberField = false,
    value,
    onChange,
    label,
    name,
    placeholder,
    required = false,
    readOnly = false,
    errorText,
    options = [],
    min,
    max,
    defaultValue,
    validatePattern = true,
    validateOnChange = false,
    onErrorChange,
    size = 'small',
    slotProps: slotPropsOverride,
    sx: sxOverride,
    ...props
  },
  ref
) {
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)

  const validate = useCallback(
    (nextValue = value) => {
      const message = runValidation(nextValue, type, required, min, max, numberField, validatePattern)
      setTouched(true)
      setError(message)
      onErrorChange?.(message)
      return message === ''
    },
    [value, type, required, min, max, numberField, validatePattern, onErrorChange]
  )

  useImperativeHandle(ref, () => ({
    validate,
    reset: () => {
      setTouched(false)
      setError('')
    },
  }))

  const handleBlur = () => validate()

  const handleValueChange = (nextValue) => {
    if (validateOnChange || touched) validate(nextValue)
  }

  const displayError = errorText || (touched ? error : '')

  // With a placeholder, keep the label floated so the two don't overlap.
  const inputLabelSlotProps = {
    ...(placeholder ? { shrink: true } : {}),
    ...slotPropsOverride?.inputLabel,
  }

  if (select) {
    // MUI renders an empty select blank; with a placeholder, show it until an option is picked.
    const placeholderSelectProps = placeholder
      ? {
          displayEmpty: true,
          renderValue: (selected) =>
            options.find((option) => option.value === selected)?.label ?? (
              <Box component="span" sx={selectPlaceholderSx}>
                {placeholder}
              </Box>
            ),
        }
      : {}

    return (
      <TextField
        select
        size={size}
        name={name}
        label={label}
        required={required}
        value={value}
        onChange={(e) => {
          onChange(e)
          handleValueChange(e.target.value)
        }}
        onBlur={handleBlur}
        error={Boolean(displayError)}
        helperText={displayError || undefined}
        fullWidth
        slotProps={{
          input: { readOnly },
          inputLabel: inputLabelSlotProps,
          select: { MenuProps: selectMenuProps, ...placeholderSelectProps },
        }}
        sx={{ ...leftAlignSelectSx, ...sxOverride }}
        {...props}
      >
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </TextField>
    )
  }

  if (autocomplete) {
    return (
      <Autocomplete
        multiple
        disableCloseOnSelect
        readOnly={readOnly}
        options={options}
        value={expandAll(value ?? [], options)}
        getOptionLabel={(option) => option.label ?? ''}
        isOptionEqualToValue={(option, val) => option.value === val.value}
        onChange={(_e, picked) => {
          const nextValue = resolveAllSelection(expandAll(value ?? [], options), picked, options)
          onChange(nextValue)
          handleValueChange(nextValue)
        }}
        onBlur={handleBlur}
        renderValue={(selected) => {
          const text = (selected.find(isAllOption) ? [selected.find(isAllOption)] : selected)
            .map((option) => option.label)
            .join(', ')
          return (
            <Box component="span" title={text} sx={selectedTextSx}>
              {text}
            </Box>
          )
        }}
        slotProps={{
          listbox: {
            sx: {
              maxHeight: 300,
              overflowY: 'auto',
              '& .MuiAutocomplete-option:not(:last-of-type)': { borderBottom: optionSeparator },
              '& .MuiAutocomplete-option[aria-selected="true"]': {
                backgroundColor: 'transparent',
                '&.Mui-focused': { backgroundColor: 'action.hover' },
              },
            },
          },
        }}
        renderOption={(optionProps, option, { selected }) => {
          const { key, ...rest } = optionProps
          return (
            <li key={key} {...rest}>
              <Checkbox
                icon={checkboxIcon}
                checkedIcon={checkboxCheckedIcon}
                checked={selected}
                sx={{ mr: 1, p: 0.25 }}
              />
              {option.label}
            </li>
          )
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            name={name}
            label={label}
            placeholder={placeholder}
            required={required}
            error={Boolean(displayError)}
            helperText={displayError || undefined}
            slotProps={{
              ...params.slotProps,
              htmlInput: { ...params.slotProps?.htmlInput, ...leftAlignInput },
            }}
            sx={whiteFieldSx}
          />
        )}
        fullWidth
        size={size}
        sx={{ ...singleLineInputRootSx, ...sxOverride }}
        {...props}
      />
    )
  }

  if (numberField) {
    return (
      <NumberField
        id={name}
        size={size}
        name={name}
        label={label}
        required={required}
        min={min}
        max={max}
        defaultValue={defaultValue}
        value={value === '' || value === undefined ? null : value}
        onValueChange={(nextValue) => {
          onChange(nextValue)
          handleValueChange(nextValue)
        }}
        onBlur={handleBlur}
        error={Boolean(displayError)}
        helperText={displayError || undefined}
        {...props}
      />
    )
  }

  if (type === 'password') {
    return (
      <TextField
        type={passwordVisible ? 'text' : 'password'}
        size={size}
        name={name}
        label={label}
        placeholder={placeholder}
        required={required}
        value={value}
        onChange={(e) => {
          onChange(e)
          handleValueChange(e.target.value)
        }}
        onBlur={handleBlur}
        error={Boolean(displayError)}
        helperText={displayError || undefined}
        fullWidth
        slotProps={{
          ...slotPropsOverride,
          inputLabel: inputLabelSlotProps,
          htmlInput: { ...leftAlignInput, ...slotPropsOverride?.htmlInput },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  onClick={() => setPasswordVisible((v) => !v)}
                  edge="end"
                  size="small"
                >
                  {passwordVisible ? (
                    <VisibilityOff fontSize="small" />
                  ) : (
                    <Visibility fontSize="small" />
                  )}
                </IconButton>
              </InputAdornment>
            ),
            ...slotPropsOverride?.input,
          },
        }}
        sx={{ ...whiteFieldSx, ...sxOverride }}
        {...props}
      />
    )
  }

  const htmlType = { email: 'email', phone: 'tel' }[type] || 'text'

  return (
    <TextField
      type={htmlType}
      size={size}
      name={name}
      label={label}
      placeholder={placeholder}
      required={required}
      value={value}
      onChange={(e) => {
        onChange(e)
        handleValueChange(e.target.value)
      }}
      onBlur={handleBlur}
      error={Boolean(displayError)}
      helperText={displayError || undefined}
      fullWidth
      slotProps={{
        ...slotPropsOverride,
        inputLabel: inputLabelSlotProps,
        htmlInput: { ...leftAlignInput, readOnly, ...slotPropsOverride?.htmlInput },
      }}
      sx={{ ...whiteFieldSx, ...sxOverride }}
      {...props}
    />
  )
})

Validator.propTypes = {
  type: PropTypes.oneOf(['text', 'email', 'password', 'username', 'phone']),
  select: PropTypes.bool,
  autocomplete: PropTypes.bool,
  numberField: PropTypes.bool,
  value: PropTypes.any,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string,
  name: PropTypes.string,
  placeholder: PropTypes.string,
  required: PropTypes.bool,
  readOnly: PropTypes.bool,
  errorText: PropTypes.string,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.any,
      label: PropTypes.string,
    })
  ),
  min: PropTypes.number,
  max: PropTypes.number,
  defaultValue: PropTypes.any,
  validatePattern: PropTypes.bool,
  validateOnChange: PropTypes.bool,
  onErrorChange: PropTypes.func,
  size: PropTypes.oneOf(['small', 'medium']),
}

export default Validator
