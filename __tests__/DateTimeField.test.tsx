jest.mock('@react-native-community/datetimepicker', () => require('../test-utils/nativeMocks').dateTimePicker());

import { Platform } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { fireEvent, render } from '@testing-library/react-native';
import DateTimeField, { defaultEventDate, mergeDateTime } from '../src/DateTimeField';
import WebDateTimeField from '../src/DateTimeField.web';

const open = DateTimePickerAndroid.open as jest.Mock;
const christmasEve = new Date(2026, 11, 24, 20, 30);

describe('mergeDateTime / defaultEventDate', () => {
  it('changes only the picked part', () => {
    const picked = new Date(2027, 0, 5, 7, 15);
    expect(mergeDateTime(christmasEve, picked, 'date')).toEqual(new Date(2027, 0, 5, 20, 30));
    expect(mergeDateTime(christmasEve, picked, 'time')).toEqual(new Date(2026, 11, 24, 7, 15));
  });

  it('starts new events at the next full hour', () => {
    expect(defaultEventDate(new Date(2026, 11, 24, 20, 30, 12))).toEqual(new Date(2026, 11, 24, 21, 0, 0, 0));
  });
});

describe('DateTimeField on Android', () => {
  beforeEach(() => {
    open.mockReset();
    jest.replaceProperty(Platform, 'OS', 'android');
  });
  afterEach(() => jest.restoreAllMocks());

  it('opens the 24 h Material dialogs and applies only a confirmed choice', async () => {
    const onChange = jest.fn();
    const view = await render(<DateTimeField label="Fecha y hora" testID="d" value={christmasEve} onChange={onChange} />);

    await fireEvent.press(view.getByRole('button', { name: /^Hora del evento: 20:30/ }));
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ mode: 'time', is24Hour: true, value: christmasEve }));

    const { onChange: dialogChange } = open.mock.calls[0][0];
    dialogChange({ type: 'dismissed' }, undefined);
    expect(onChange).not.toHaveBeenCalled();
    dialogChange({ type: 'set' }, new Date(2026, 0, 1, 9, 5));
    expect(onChange).toHaveBeenCalledWith(new Date(2026, 11, 24, 9, 5));
  });
});

describe('DateTimeField on iOS', () => {
  it('shows a spinner sheet that closes with "Listo" and labels both parts', async () => {
    const onChange = jest.fn();
    const view = await render(<DateTimeField label="Fecha y hora" testID="d" value={null} onChange={onChange} />);

    expect(view.getByRole('button', { name: 'Fecha del evento: sin elegir' }).props.accessibilityHint).toBe('Abre el calendario');
    await fireEvent.press(view.getByTestId('d-day'));
    const picker = view.getByTestId('d-picker');
    expect(picker.props).toMatchObject({ mode: 'date', display: 'spinner', locale: 'es-CL' });

    await fireEvent(picker, 'onChange', { type: 'set' }, new Date(2026, 11, 31));
    expect(onChange.mock.calls[0][0].getDate()).toBe(31);

    await fireEvent.press(view.getByRole('button', { name: 'Listo, cerrar selector' }));
    expect(view.queryByTestId('d-picker')).toBeNull();
  });
});

describe('DateTimeField on web', () => {
  it('uses the browser datetime-local input and reports invalid state', async () => {
    const onChange = jest.fn();
    const view = await render(
      <WebDateTimeField label="Fecha y hora" value={christmasEve} onChange={onChange} error="Elige la fecha y la hora del evento." />,
    );
    const input = view.getByLabelText('Fecha y hora del evento');

    expect(input.props).toMatchObject({ type: 'datetime-local', value: '2026-12-24T20:30', 'aria-invalid': true });
    fireEvent(input, 'onChange', { target: { value: '2026-12-30T18:00' } });
    expect(onChange).toHaveBeenCalledWith(new Date(2026, 11, 30, 18, 0));
    fireEvent(input, 'onChange', { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
