exports.httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

exports.notFound = (req, res) => {
    res.status(404).render('error', {
        code: '404',
        message: 'Page not found'
    });
};

exports.server = (err, req, res, next) => {
    const status = err.status || 500;

    if (status >= 500) console.error(err);

    res.status(status).render('error', {
        code: String(status),
        message: status >= 500
            ? 'Something went wrong'
            : (err.message || 'Request failed')
    });
};