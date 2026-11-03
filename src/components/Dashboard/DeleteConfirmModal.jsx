import styled from '@emotion/styled'
import PropTypes from 'prop-types'
import Modal from '../common/Modal/Modal'
import { ErrorBanner, Actions, CancelButton, SubmitButton } from './formModalStyles'
import { theme } from '../../styles/theme'

const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${theme.spacing.md};
`

const Message = styled.p`
  margin: 0;
  font-size: 15px;
  color: ${theme.colors.text};
  overflow-wrap: anywhere;
`

const DeleteConfirmModal = ({ title, description, onClose, onConfirm, isDeleting, error }) => (
  <Modal open onClose={onClose} title={title} maxWidth="440px">
    <Content>
      {error && <ErrorBanner>{error}</ErrorBanner>}

      <Message>{description} This can&apos;t be undone.</Message>

      <Actions>
        <CancelButton type="button" variant="secondary" onClick={onClose} disabled={isDeleting}>
          Cancel
        </CancelButton>
        <SubmitButton type="button" variant="danger" onClick={onConfirm} isLoading={isDeleting}>
          Delete
        </SubmitButton>
      </Actions>
    </Content>
  </Modal>
)

DeleteConfirmModal.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.node.isRequired,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  isDeleting: PropTypes.bool,
  error: PropTypes.string,
}

export default DeleteConfirmModal
